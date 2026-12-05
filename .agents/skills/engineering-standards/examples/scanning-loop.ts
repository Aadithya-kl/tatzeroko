/**
 * A tight scanning loop: one cursor moving through a sequence of cases, kept
 * together, each commented where it is decided.
 */

const SLASH = 0x2f;
const STAR = 0x2a;
const QUOTE = 0x27;
const BACKSLASH = 0x5c;
const UNDERSCORE = 0x5f;
const DIGIT_0 = 0x30;
const DIGIT_9 = 0x39;
const UPPER_A = 0x41;
const UPPER_Z = 0x5a;
const LOWER_A = 0x61;
const LOWER_Z = 0x7a;

/**
 * Offsets where ASCII identifiers start, outside comments and single-quoted
 * strings. An unterminated comment or string runs to the end of the text.
 */
export const identifierStarts = (text: string): number[] => {
	const starts: number[] = [];
	const end = text.length;
	let i = 0;

	while (i < end) {
		const code = text.charCodeAt(i);

		if (code === SLASH && text.charCodeAt(i + 1) === SLASH) {
			// A line comment runs to the end of its line.
			const lineEnd = text.indexOf("\n", i + 2);
			i = lineEnd < 0 ? end : lineEnd + 1;
			continue;
		}
		if (code === SLASH && text.charCodeAt(i + 1) === STAR) {
			// A block comment runs to the first `*/`; comments do not nest.
			const close = text.indexOf("*/", i + 2);
			i = close < 0 ? end : close + 2;
			continue;
		}
		if (code === QUOTE) {
			// A string runs to the next quote that a backslash does not escape.
			i++;
			while (i < end && text.charCodeAt(i) !== QUOTE) {
				i += text.charCodeAt(i) === BACKSLASH ? 2 : 1;
			}
			i++;
			continue;
		}
		if (isIdentifierPart(code)) {
			// A word is an identifier unless it starts with a digit, as in `0x1f`.
			if (isIdentifierStart(code)) {
				starts.push(i);
			}
			i++;
			while (i < end && isIdentifierPart(text.charCodeAt(i))) {
				i++;
			}
			continue;
		}
		i++;
	}

	return starts;
};

const isIdentifierStart = (code: number): boolean =>
	(code >= LOWER_A && code <= LOWER_Z) ||
	(code >= UPPER_A && code <= UPPER_Z) ||
	code === UNDERSCORE;

const isIdentifierPart = (code: number): boolean =>
	isIdentifierStart(code) || (code >= DIGIT_0 && code <= DIGIT_9);
