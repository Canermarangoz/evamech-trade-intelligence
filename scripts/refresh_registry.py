#!/usr/bin/env python3
"""Optional company identity candidates from official free GLEIF LEI API.
Never conflates a corporate identity record with a shipment, purchase or supplier.
"""
import datetime as dt
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
COMPANIES=ROOT/"data"/"companies.json"
OUTPUT=ROOT/"data"/"registry.json"
ENDPOINT="https://api.gleif.org/api/v1/lei-records"
SUFFIX={"a","as","anonim","sirketi","sanayi","ticaret","ve","ltd","limited","sti","s","co","llc","inc","company","gmbh","group","sa","sarl","corporation","manufacturing","elektrolitik"}

def norm(text):
    text=unicodedata.normalize("NFKD",str(text or ""))
    return re.sub(r"[^a-z0-9 ]+"," ", "".join(c for c in text.casefold() if not unicodedata.combining(c))).strip()

def words(text):
    return {w for w in norm(text).split() if len(w)>1 and w not in SUFFIX}

def confidence(a,b):
    wa,wb=words(a),words(b)
    return round(len(wa&wb)/len(wa|wb),3) if wa and wb else 0

def query(name):
    tokens=[w for w in norm(name).split() if w not in SUFFIX and len(w)>2]
    return " ".join(tokens[:2]) if len(tokens)>1 else " ".join(tokens[:1])

def lookup(company):
    phrase=query(company["name"])
    if len(phrase)<4:return []
    url=ENDPOINT+"?"+urllib.parse.urlencode({"filter[entity.legalName]":phrase,"page[size]":20})
    req=urllib.request.Request(url,headers={"Accept":"application/vnd.api+json","User-Agent":"EvamechCompanyRegistry/1.0"})
    with urllib.request.urlopen(req,timeout=30) as resp:
        body=json.load(resp)
    records=[]
    for item in body.get("data",[]):
        attrs=item.get("attributes") or {}
        ent=attrs.get("entity") or {}
        legal=(ent.get("legalName") or {}).get("name","")
        address=ent.get("legalAddress") or {}
        country=address.get("country") or (ent.get("headquartersAddress") or {}).get("country")
        score=confidence(company["name"],legal)
        if country!=company.get("country_iso") or score<0.75:
            continue
        records.append(dict(account_id=company["id"],searched_name=company["name"],
            lei=item.get("id"),legal_name=legal,country_code=country,city=address.get("city"),
            entity_status=ent.get("status"),registration_status=(attrs.get("registration") or {}).get("status"),
            match_score=score,evidence_status="identity_candidate_requires_review",
            source_url="https://search.gleif.org/#/record/"+str(item.get("id")),
            does_not_prove_trade=True))
    return sorted(records,key=lambda x:-x["match_score"])[:3]

def main():
    companies=json.loads(COMPANIES.read_text(encoding="utf-8"))["companies"]
    old=json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
    results,failures=[],[]
    attempts=0
    for company in companies:
        if len(company.get("country_iso",""))!=2 or len(words(company["name"]))<2:
            continue
        try:
            results.extend(lookup(company))
            attempts+=1
        except Exception as exc:
            failures.append(dict(company=company["name"],error=type(exc).__name__))
        time.sleep(1.2)
    if attempts==0:
        raise SystemExit("All GLEIF lookups failed, existing file retained")
    payload=dict(provider="GLEIF Global LEI Index",checked_at=dt.datetime.now(dt.timezone.utc).isoformat(),
        records=results,search_count=attempts,failed_searches=failures,
        notice="Possible corporate registration matches only; not proof of imports, exporter relationships or purchases.")
    OUTPUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("GLEIF registry: searched",attempts,"candidate records",len(results),"failed",len(failures))

if __name__=="__main__":
    main()
