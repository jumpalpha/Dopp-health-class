import json,re,sys
repo=sys.argv[1]
s=open(repo+'/classwork_data.js').read()
units=json.loads(s[s.find('['):s.rfind(']')+1])
import os
OLD=os.path.join(os.path.dirname(__file__),'taboo_curated.json')
old={c['word'].lower():c['forbidden'] for c in json.load(open(OLD))} if os.path.exists(OLD) else {}
STOP=set("""a an the and or of to in on for with without by from as at is are be been being it its this that these those your you yours their them they his her him she he we our us one ones who whom which what when where how why not no but if than then so such can may might will would should could also often usually very more most less least other others another each every all any some both between into over under about after before during while up down out off just only own same like through per such toward towards against among until upon whether either neither do does did done make makes made using use used uses way ways thing things something someone person people help helps having have has get gets being kind type part form called also includes including include based small large long short new two three five group process ability state set term range level want wants fully saying found change changes keeping keep work works developing greater third first second step steps quickly basic certain specific common commonly important especially mainly mostly usually often typically called known means mean refers refer someone something everyday day daily time times high low good better best well real actual actually around without within across along along take takes taking give gives giving show shows showing tell tells feel feels thinks think helpful effects effect result results cause causes caused causing increase increases reduce reduces lower raises affect affects involves involving provide provides needed need needs able enough many much several whole full certain overall distinctive describe approach deliberate decision persistent repeated recurring sudden ongoing extended period periods amount amounts number numbers others order""" .split())
def stem(w): return re.sub(r'(ies|es|s|ing|ed)$','',w)
cards=[]
for u in units:
  for t in u['terms']:
    if t.get('s',1)==0: continue
    term=t['t'].strip()
    termwords=[w for w in re.findall(r"[A-Za-z][A-Za-z'\-]+",re.sub(r'\(.*?\)','',term).lower())]
    tstems={stem(w) for w in termwords}
    forb=[]
    key=term.lower()
    if key in old: forb=old[key][:5]
    else:
      seen={stem(w) for w in forb}|tstems
      for w in re.findall(r"[A-Za-z][A-Za-z\-]+",t['d'].lower()):
        w=w.strip('-')
        if w in STOP or len(w)<4: continue
        st=stem(w)
        if st in seen: continue
        seen.add(st); forb.append(w)
        if len(forb)>=4: break
    cards.append({"w":term,"f":forb[:5],"c":t['c'],"u":u['unit']})
out={"units":[{"unit":u['unit'],"title":u['title'],"chapters":u['chapters']} for u in units],"cards":cards}
# dedupe same term in same unit
seen=set(); cc=[]
for c in cards:
  k=(c['w'].lower(),c['u'])
  if k in seen: continue
  seen.add(k); cc.append(c)
out['cards']=cc
open(repo+'/taboo_cards.js','w').write("// Health Taboo cards, built from classwork_data.js key terms (sensitive terms left out).\n// w = word, f = forbidden words, c = chapter, u = unit. Regenerate rather than editing by hand.\nwindow.TABOO_DATA = "+json.dumps(out,separators=(',',':'))+";\n")
print(len(cc))
import collections; print(collections.Counter(c['u'] for c in cc))
