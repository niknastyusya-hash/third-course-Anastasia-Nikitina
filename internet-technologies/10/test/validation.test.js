'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { isPositiveInteger } = require('../app');

test('валидные значения: положительные целые числа', () => {
  assert.equal(isPositiveInteger(3), true);
  assert.equal(isPositiveInteger(1), true);
  assert.equal(isPositiveInteger(Number.MAX_SAFE_INTEGER), true);
});

test('граничные и невалидные значения', () => {
  assert.equal(isPositiveInteger(0), false);
  assert.equal(isPositiveInteger(-3), false);
  assert.equal(isPositiveInteger('3'), false);      
  assert.equal(isPositiveInteger(1.5), false);     
  assert.equal(isPositiveInteger(NaN), false);
  assert.equal(isPositiveInteger(Infinity), false);
  assert.equal(isPositiveInteger(null), false);
  assert.equal(isPositiveInteger(undefined), false);
  assert.equal(isPositiveInteger({}), false);
});
