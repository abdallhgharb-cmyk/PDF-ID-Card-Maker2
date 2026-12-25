import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeResponsiveZoom,
  computeScaledDimensions,
  sanitizeFilename,
} from './reportHelpers';

test('computeResponsiveZoom scales mobile widths cleanly and caps desktop zoom', () => {
  assert.equal(computeResponsiveZoom(1440), 0.92);
  assert.equal(computeResponsiveZoom(390), 0.46);
  assert.equal(computeResponsiveZoom(240), 0.42);
  assert.equal(computeResponsiveZoom(0), 0.92);
});

test('computeScaledDimensions preserves aspect ratio and guards invalid sizes', () => {
  assert.deepEqual(computeScaledDimensions(0, 800, 1600), { width: 0, height: 0 });
  assert.deepEqual(computeScaledDimensions(Number.NaN, 800, 1600), { width: 0, height: 0 });
  assert.deepEqual(computeScaledDimensions(800, 600, 1600), { width: 800, height: 600 });
  assert.deepEqual(computeScaledDimensions(3200, 1600, 1600), { width: 1600, height: 800 });
  assert.deepEqual(computeScaledDimensions(1000, 4000, 1600), { width: 400, height: 1600 });
});

test('sanitizeFilename removes unsafe characters and applies fallback', () => {
  assert.equal(sanitizeFilename('فاطمة حسن / قبالة: 2', 'افتراضي'), 'فاطمة-حسن-قبالة-2');
  assert.equal(sanitizeFilename('   ', 'تكليف-القبالة'), 'تكليف-القبالة');
  assert.equal(sanitizeFilename('***', 'صورة-موقعة'), 'صورة-موقعة');
});
