/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EXPORT_OUTPUT_PATH } from "./paths.mjs";
import { TOOLING_LOG_ROOT } from "./logging.mjs";
import { readJson } from "../src/metadata/manifest.mjs";

export const DEFAULT_EXCLUDED_DIRECTORY_NAMES = Object.freeze([".git", ".venv", "venv", "__pycache__", "target", "models-cache", "generated-media", ".pytest_cache", ".ruff_cache", ".mypy_cache", ".cache", ".gradle", ".next", ".nyc_output", ".parcel-cache", ".turbo", "build-artifacts", "coverage", "dist", "node_modules", "runtime-data", "test-results", "local-data", "market-data", "backups"]);

const { relocationPrefix } = readJson("src/config/storage/data/paths.json");
const escapedPrefix = relocationPrefix.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
export const RELOCATED_STORAGE_DIRECTORY = new RegExp(`^${escapedPrefix}`, "u");

export const DEFAULT_EXCLUDED_RELATIVE_PREFIXES = Object.freeze([EXPORT_OUTPUT_PATH, TOOLING_LOG_ROOT, "release"]);

export const DEFAULT_EXCLUDED_FILE_NAMES = Object.freeze([".DS_Store", ".env", ".env.development", ".env.development.local", ".env.local", ".env.production", ".env.production.local", ".env.test", ".env.test.local", ".eslintcache", "Thumbs.db", "coverage.xml", "desktop.ini", "lcov.info"]);

export const REPOSITORY_PATCH_EXTENSION = ".patch";

export const DEFAULT_EXCLUDED_EXTENSIONS = Object.freeze([".safetensors", ".ckpt", ".gguf", ".pt", ".pth", ".onnx", ".pyc", ".key", ".pem", ".pfx", ".bak", ".db", ".deb", ".diff", ".dmg", ".exe", ".far", ".gz", ".log", ".map", ".msi", ".orig", REPOSITORY_PATCH_EXTENSION, ".pkg", ".rej", ".rpm", ".sqlite", ".sqlite3", ".swo", ".swp", ".tar", ".temp", ".tgz", ".tmp", ".tsbuildinfo", ".zip", ".7z", ".parquet", ".duckdb", ".wal", ".sqlite-wal", ".sqlite-shm", ".sqlite3-wal", ".sqlite3-shm", ".db-wal", ".db-shm"]);

export const DEFAULT_BINARY_EXTENSIONS = Object.freeze([".aac", ".aif", ".aiff", ".ani", ".apng", ".app", ".avif", ".avi", ".bin", ".bmp", ".bz2", ".class", ".cur", ".db", ".deb", ".dds", ".dll", ".dmg", ".doc", ".docx", ".dylib", ".eot", ".exe", ".flac", ".gif", ".gz", ".heic", ".heif", ".icns", ".ico", ".jar", ".jpeg", ".jpg", ".ktx", ".ktx2", ".m4a", ".m4v", ".mid", ".midi", ".mkv", ".mov", ".mp3", ".mp4", ".msi", ".npy", ".npz", ".ogg", ".opus", ".otf", ".pdf", ".pkg", ".pkl", ".png", ".ppt", ".pptx", ".pyd", ".rar", ".rpm", ".sqlite", ".so", ".tar", ".tga", ".tif", ".tiff", ".ttc", ".ttf", ".wasm", ".wav", ".webm", ".webp", ".woff", ".woff2", ".xls", ".xlsx", ".xz", ".7z", ".zip"]);

export const BINARY_CONTENT_PROBE = Object.freeze({ sampleSizeBytes: 8192, maxTextControlByteRatio: 0.3, controlByteExclusiveLimit: 32, deleteByte: 127, permittedWhitespaceBytes: Object.freeze([9, 10, 12, 13]) });
