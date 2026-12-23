# usage: python3 -I build_data.py <tempolife-foods.json> <out.json>
import json,sys
rows=[]
for x in json.load(open(sys.argv[1])):
    if x['source']!='usda_sr_legacy' or x['kcal_per_100g'] is None: continue
    n=lambda k: round(x[k] or 0,1)
    rows.append([x['name'],n('kcal_per_100g'),n('protein_g'),n('carbs_g'),n('fat_g'),n('fiber_g')])
g={}
for r in rows: g.setdefault(r[0],[]).append(r)
rows=[sorted(v,key=lambda r:r[1])[len(v)//2] for v in g.values()]  # same name: keep the median-kcal row
json.dump(rows,open(sys.argv[2],'w'),separators=(',',':'))
print(len(rows))
