import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatDateTime } from '../src/utils/date';

test('tarih ve saati Türkçe yazar', () => {
  assert.equal(formatDateTime(new Date(2026, 10, 28, 11, 0).getTime()), '28 Kasım Cumartesi, 11.00');
  assert.equal(formatDateTime(new Date(2027, 0, 3, 9, 5).getTime()), '3 Ocak Pazar, 09.05');
});
