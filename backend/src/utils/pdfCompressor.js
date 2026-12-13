import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { promisify } from 'util';
import { env } from '../config/env.js';
import { logger } from './logger.js';

const execFileAsync = promisify(execFile);

const VALID_PRESETS = new Set(['lossless', 'printer', 'prepress', 'ebook', 'screen']);

function getGhostscriptCandidates() {
  if (env.pdfCompression.bin) {
    return [env.pdfCompression.bin];
  }
  return process.platform === 'win32'
    ? ['gswin64c', 'gswin32c', 'gs']
    : ['gs'];
}

async function isValidPdfHeader(filePath) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buf = Buffer.alloc(5);
    const { bytesRead } = await handle.read(buf, 0, 5, 0);
    return bytesRead === 5 && buf.toString('ascii') === '%PDF-';
  } finally {
    await handle.close();
  }
}

function buildGhostscriptArgs(preset, outputPath, inputPath) {
  const baseArgs = [
    '-sDEVICE=pdfwrite',
    '-dCompatibilityLevel=1.4',
    '-dNOPAUSE',
    '-dQUIET',
    '-dBATCH',
    '-dDetectDuplicateImages=true',
    '-dCompressFonts=true',
    '-dSubsetFonts=true',
    '-dCompressStreams=true',
  ];

  if (preset === 'lossless') {
    // High-quality lossless optimization: no downsampling, lossless Flate image encoding
    return [
      ...baseArgs,
      '-dPDFSETTINGS=/prepress',
      '-dDownsampleColorImages=false',
      '-dDownsampleGrayImages=false',
      '-dDownsampleMonoImages=false',
      '-dAutoFilterColorImages=false',
      '-dAutoFilterGrayImages=false',
      '-dColorImageFilter=/FlateEncode',
      '-dGrayImageFilter=/FlateEncode',
      `-sOutputFile=${outputPath}`,
      inputPath,
    ];
  }

  return [
    ...baseArgs,
    `-dPDFSETTINGS=/${preset}`,
    `-sOutputFile=${outputPath}`,
    inputPath,
  ];
}

/**
 * Compresses a PDF using Ghostscript without degrading visual/print quality (default: lossless).
 * Falls back safely to the original file if Ghostscript is unavailable or does not reduce size.
 */
export async function compressPdfIfPossible(inputPath, originalSize) {
  const noopResult = {
    outputPath: inputPath,
    finalSize: originalSize,
    compressed: false,
    cleanup: async () => {},
  };

  if (!env.pdfCompression.enabled) {
    return noopResult;
  }

  const preset = VALID_PRESETS.has(env.pdfCompression.quality)
    ? env.pdfCompression.quality
    : 'lossless';

  const compressedTempPath = path.join(
    path.dirname(inputPath),
    `compressed-${crypto.randomUUID()}.pdf`
  );

  const args = buildGhostscriptArgs(preset, compressedTempPath, inputPath);
  const candidates = getGhostscriptCandidates();
  let executed = false;

  for (const bin of candidates) {
    try {
      await execFileAsync(bin, args, { timeout: 30000 });
      executed = true;
      break;
    } catch (err) {
      if (err?.code === 'ENOENT') {
        continue;
      }
      logger.warn('Ghostscript PDF compression failed; falling back to original PDF', {
        code: err?.code || 'GS_ERR',
      });
      break;
    }
  }

  if (!executed) {
    try {
      await fs.promises.unlink(compressedTempPath);
    } catch {
      // ignore
    }
    return noopResult;
  }

  try {
    const stat = await fs.promises.stat(compressedTempPath);
    const valid = stat.size > 0 && (await isValidPdfHeader(compressedTempPath));

    if (valid && stat.size < originalSize) {
      return {
        outputPath: compressedTempPath,
        finalSize: stat.size,
        compressed: true,
        cleanup: async () => {
          try {
            await fs.promises.unlink(compressedTempPath);
          } catch {
            // ignore
          }
        },
      };
    }

    await fs.promises.unlink(compressedTempPath);
    return noopResult;
  } catch {
    try {
      await fs.promises.unlink(compressedTempPath);
    } catch {
      // ignore
    }
    return noopResult;
  }
}
