import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIssue, appendRecords, type Conference } from './add-conference.mts';

const record: Conference = {
  name: 'Example 2027',
  siteUrl: 'https://example.com/',
  supportName: '学生支援',
  supportUrl: 'https://example.com/support',
  deadline: '売り切れ次第',
  eventDate: '2027/02/13'
};
const body = (value: unknown) => '## 掲載データ\n\n```json\n' + JSON.stringify(value) + '\n```\n\n## 補足\n';

test('parse single object and array', () => {
  assert.deepEqual(parseIssue(body(record)), [record]);
  assert.deepEqual(parseIssue(body([record])), [record]);
});
test('append and deduplicate existing records', () => {
  assert.deepEqual(appendRecords([], [record, record]), [record]);
  assert.deepEqual(appendRecords([record], [record]), [record]);
});
test('reject missing fields, extra keys, unsafe URLs and invalid dates', () => {
  for (const invalid of [{ ...record, name: '' }, { ...record, unknown: 'x' }, { ...record, supportUrl: 'javascript:alert(1)' }, { ...record, eventDate: 'tomorrow' }, { ...record, eventDate: '2027/02/30' }]) {
    assert.throws(() => parseIssue(body(invalid)));
  }
});
test('reject absent, ambiguous or invalid JSON', () => {
  assert.throws(() => parseIssue('plain text'));
  assert.throws(() => parseIssue(body(record) + body(record)));
  assert.throws(() => parseIssue('```json\nbad\n```'));
});
test('reject conflicting support information', () => {
  assert.throws(() => appendRecords([record], [{ ...record, deadline: '2027/01/01' }]));
});
