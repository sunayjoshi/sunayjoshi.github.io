#!/usr/bin/env python3
"""Rebuild rankings from frozen judgments; no model, network or random numbers.

Run: python rebuild-rankings.py [--check]
Inputs: ideas.json, ranking-inputs.json, ranking-method.json.
Output: rankings.json. --check verifies byte-for-byte reproduction without writes.
"""
import argparse
import hashlib
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parent
D = lambda x: Decimal(str(x))

def round1(value):
    return float(D(value).quantize(D('0.1'), rounding=ROUND_HALF_UP))

def fingerprint(idea, supplemental=None):
    fields = {k: idea.get(k) for k in ['id', 'title', 'scope', 'gate', 'original_text']}
    if supplemental:
        fields['supplemental'] = supplemental
    raw = json.dumps(fields, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
    return hashlib.sha256(raw).hexdigest()

def competition_ranks(rows, values):
    return {row['id']: 1 + sum(v > values[row['id']] for v in values.values()) for row in rows}

def recompute(method, inputs, ideas):
    assert inputs['method_version'] == method['version'], 'Rubric/input version mismatch'
    canonical = {x['id']: x for x in ideas['ideas']}
    supplemental = inputs['supplemental']
    records = inputs['assessments']
    assert len(records) == len({x['id'] for x in records}), 'Duplicate assessment ID'
    assert not (set(method['excluded_ids']) & set(canonical)), 'Hidden idea in public data'
    output = {
        'updated': method['assessment_date'],
        'method_version': method['version'],
        'caveat': method['interpretation'],
        'provenance': {'inputs': 'ranking-inputs.json', 'method': 'ranking-method.json',
                       'calculator': 'rebuild-rankings.py', 'source_commit': inputs['source_commit']},
        'surprise': [], 'startup': [], 'supplemental': supplemental,
    }
    for record in records:
        identity, canonical_id = record['id'], record['idea_id']
        assert canonical_id in canonical, ('Not a visible idea', identity)
        idea = canonical[canonical_id]
        assert record['source_fingerprint'] == fingerprint(idea, supplemental.get(identity)), ('Source changed; review required', identity)
        for name in ['originality', 'startup']:
            rating = record[name]
            keys = ['departure', 'consequence'] if name == 'originality' else ['demand', 'product', 'edge']
            lo, hi = (0, 4) if name == 'originality' else (1, 10)
            assert all(type(rating[k]) is int and lo <= rating[k] <= hi for k in keys), ('Invalid components', identity, name)
            assert all(rating[k + '_reason'].strip() for k in keys), ('Missing explanation', identity, name)
            row = {
                'id': identity, 'idea_id': canonical_id, 'title': record['title'],
                'assessment_version': method['version'], 'assessment_date': record['assessed_at'],
                'evaluator': record['evaluator'], 'source_fingerprint': record['source_fingerprint'],
                'source_excerpt': record['source_excerpt'], 'source_location': record['source_location'],
                'source_url': record['source_url'], 'evidence_status': rating['evidence_status'],
                'component_reasons': {key: rating[key + '_reason'] for key in keys},
                'missing_evidence': rating['missing_evidence'], 'sources': rating.get('sources', []),
                'change_reason': rating['change_reason'], 'prior_score': record['prior_scores'].get(name),
            }
            if name == 'originality':
                row['components'] = {k: rating[k] for k in keys}
                weights = method['originality']['weights']
                row['score'] = round1(D(1) + D(9) * sum(D(rating[k]) * D(weights[k]) for k in keys) / D(4))
                row['baseline'] = rating['baseline']
                row['why'] = rating['departure_reason'] + ' ' + rating['consequence_reason']
                output['surprise'].append(row)
            else:
                row.update({k: rating[k] for k in keys})
                weights = method['startup']['weights']
                row['total'] = round1(D(10) * sum(D(rating[k]) * D(weights[k]) for k in keys))
                row['evaluated_scope'] = rating['buyer_product']
                row['why'] = rating['buyer_product'] + ' ' + rating['product_reason'] + ' ' + rating['edge_reason']
                output['startup'].append(row)
    for name, score_key in [('surprise', 'score'), ('startup', 'total')]:
        rows = output[name]
        rank = competition_ranks(rows, {r['id']: D(r[score_key]) for r in rows})
        for r in rows:
            r['rank'] = rank[r['id']]
        scenarios = method['originality' if name == 'surprise' else 'startup']['sensitivity_weights']
        ranks_by_scenario = []
        for weights in scenarios:
            assert sum(D(v) for v in weights.values()) == 1
            values = {}
            for r in rows:
                components = r['components'] if name == 'surprise' else r
                weighted = sum(D(components[k]) * D(v) for k, v in weights.items())
                values[r['id']] = D(round1(1 + D(9) * weighted / 4 if name == 'surprise' else 10 * weighted))
            ranks_by_scenario.append(competition_ranks(rows, values))
        for r in rows:
            ranks = [s[r['id']] for s in ranks_by_scenario]
            r['weight_sensitivity'] = {'min_rank': min(ranks), 'max_rank': max(ranks), 'scenarios': len(scenarios)}
        rows.sort(key=lambda r: (-r[score_key], r['id']))
    assert {r['id'] for r in output['startup']} == {r['id'] for r in output['surprise']}
    for idea in ideas['ideas']:
        if idea.get('F') is None:
            continue
        fc, ic = idea['F_components'], idea['I_components']
        rules = ideas['method']['refinement']
        f = min(sum(D(fc[k]) * D(w) for k, w in rules['feasibility']['weights'].items()), min(map(D, fc.values())) + 1)
        i = sum(D(ic[k]) * D(w) for k, w in rules['impact']['weights'].items())
        assert (round1(f), round1(i)) == (idea['F'], idea['I']), ('Research formula mismatch', idea['id'])
    output['coverage'] = {
        'canonical_ideas': len(canonical), 'assessments_per_pool': len(records),
        'canonical_ideas_assessed': len({r['idea_id'] for r in records}),
        'unscored_ids': sorted(set(canonical) - {r['idea_id'] for r in records}),
        'research_scored': sum(x.get('F') is not None for x in ideas['ideas']),
    }
    return output

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    read = lambda name: json.loads((ROOT / name).read_text())
    output = recompute(read('ranking-method.json'), read('ranking-inputs.json'), read('ideas.json'))
    encoded = json.dumps(output, ensure_ascii=False, indent=2) + '\n'
    if args.check:
        assert (ROOT / 'rankings.json').read_text() == encoded, 'Stored ranking differs from frozen inputs/formula'
    else:
        (ROOT / 'rankings.json').write_text(encoded)
    print(json.dumps({'verified': args.check, 'coverage': output['coverage'], 'sha256': hashlib.sha256(encoded.encode()).hexdigest()}))

if __name__ == '__main__':
    main()
