import * as assert from 'assert';
import { findReferenceAt, findReferences } from '../../references';

suite('findReferences', () => {
    test('finds every reference form', () => {
        const line = '%demo %{demo} %{?demo} %{?demo:text} %{!?demo:text} %?demo';
        const references = findReferences(line);

        assert.strictEqual(references.length, 6);
        assert.ok(references.every(reference => reference.name === 'demo'));
        assert.strictEqual(line.slice(references[3].start, references[3].end), '%{?demo:text}');
    });

    test('skips %% and keywords', () => {
        assert.deepStrictEqual(findReferences('%%{demo} %install %files %if'), []);
    });

    test('skips directives in braces but not other keywords', () => {
        assert.deepStrictEqual(
            findReferences('%{dnl %{demo}} %{license}').map(reference => reference.name),
            ['demo', 'license']
        );
    });

    test('picks the innermost reference', () => {
        const line = '%{?demo:%{other}}';

        assert.strictEqual(findReferenceAt(line, 1)!.name, 'demo');
        assert.strictEqual(findReferenceAt(line, 11)!.name, 'other');
    });

    test('returns nothing outside references', () => {
        assert.strictEqual(findReferenceAt('echo %{demo}', 2), undefined);
    });
});