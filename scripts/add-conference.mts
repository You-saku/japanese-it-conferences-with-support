import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const keys = ['name', 'siteUrl', 'supportName', 'supportUrl', 'deadline', 'eventDate'] as const;
// eslint-disable-next-line no-control-regex -- 制御文字を含む値を拒否するため
const controlCharacters = /[\x00-\x1f\x7f]/;
export type Conference = Record<(typeof keys)[number], string>;

export function parseIssue(body: unknown): Conference[] {
	if (typeof body !== 'string') throw new Error('Issue body is missing');
	const blocks = [...body.matchAll(/^```json[ \t]*\r?\n([\s\S]*?)^\s*```[ \t]*$/gm)];
	if (blocks.length !== 1) throw new Error('Exactly one JSON code block is required');
	const value: unknown = JSON.parse(blocks[0][1]);
	const records: unknown[] = Array.isArray(value) ? value : [value];
	if (records.length === 0 || records.length > 20) throw new Error('Expected 1–20 support records');
	return records.map(validate);
}

function validate(record: unknown): Conference {
	if (
		!record ||
		typeof record !== 'object' ||
		Array.isArray(record) ||
		Object.keys(record).length !== keys.length ||
		!keys.every((key) => Object.hasOwn(record, key))
	) {
		throw new Error('Expected exactly the six conference fields');
	}
	const fields = record as Record<string, unknown>;
	const readField = (key: keyof Conference): string => {
		const value = fields[key];
		if (
			typeof value !== 'string' ||
			value.trim().length === 0 ||
			value.length > 2048 ||
			controlCharacters.test(value)
		) {
			throw new Error('Invalid ' + key);
		}
		return value.trim();
	};
	const result: Conference = {
		name: readField('name'),
		siteUrl: readField('siteUrl'),
		supportName: readField('supportName'),
		supportUrl: readField('supportUrl'),
		deadline: readField('deadline'),
		eventDate: readField('eventDate'),
	};
	for (const key of ['siteUrl', 'supportUrl'] as const) {
		const url = new URL(result[key]);
		if (url.protocol !== 'https:' || url.username || url.password)
			throw new Error('Expected HTTPS URL: ' + key);
	}
	const dates = /^(\d{4})\/(\d{2})\/(\d{2})(?:〜(\d{2})\/(\d{2}))?$/.exec(result.eventDate);
	if (
		!dates ||
		!validDate(dates[1], dates[2], dates[3]) ||
		(dates[4] && !validDate(dates[1], dates[4], dates[5]))
	) {
		throw new Error('Invalid eventDate format (YYYY/MM/DD or YYYY/MM/DD〜MM/DD)');
	}
	return result;
}

function validDate(year: string, month: string, day: string): boolean {
	const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
	return (
		date.getUTCFullYear() === Number(year) &&
		date.getUTCMonth() + 1 === Number(month) &&
		date.getUTCDate() === Number(day)
	);
}

function key(record: Conference): string {
	return JSON.stringify([record.name, record.supportName, record.eventDate]);
}

export function appendRecords(existing: unknown, incoming: unknown[]): Conference[] {
	if (!Array.isArray(existing)) throw new Error('Existing data must be an array');
	const updated = existing.map(validate);
	const seen = new Map(updated.map((record) => [key(record), record]));
	for (const record of incoming.map(validate)) {
		const match = seen.get(key(record));
		if (match) {
			if (JSON.stringify(match) !== JSON.stringify(record))
				throw new Error('Conflicting existing support: ' + record.name);
			continue;
		}
		updated.push(record);
		seen.set(key(record), record);
	}
	return updated;
}

async function main() {
	const eventPath = process.env.GITHUB_EVENT_PATH;
	if (!eventPath) throw new Error('GITHUB_EVENT_PATH is required');
	const event: { issue?: { body?: unknown } } = JSON.parse(await readFile(eventPath, 'utf8'));
	const path = new URL('../src/data/conferences.json', import.meta.url);
	const existing: unknown = JSON.parse(await readFile(path, 'utf8'));
	if (!Array.isArray(existing)) throw new Error('Existing data must be an array');
	const updated = appendRecords(existing, parseIssue(event.issue?.body));
	if (updated.length !== existing.length) {
		await writeFile(path, JSON.stringify(updated, null, 2) + '\n');
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main();
}
