#!/usr/bin/env python3
"""Daily free GLEIF legal-name discovery for manual company qualification.

No candidate from this source is treated as a verified manufacturer or
evidence of a purchase. Legal entity names may include non-producers.
"""
from datetime import datetime,timezone
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/"data"/"lei_discovery.json"
API="https://api.gleif.org/api/v1/lei-records"
TERMS=["Cable","Cables","Kabel","Kablo","Wire","Wires","Conductors","Cavi"]
COUNTRY_NAMES={
"TR":"Türkiye","DE":"Almanya","FR":"Fransa","IT":"İtalya","PL":"Polonya",
"US":"ABD","GB":"Birleşik Krallık","IN":"Hindistan","CN":"Çin","ES":"İspanya",
"NL":"Hollanda","BE":"Belçika","SE":"İsveç","NO":"Norveç","FI":"Finlandiya",
"DK":"Danimarka","CH":"İsviçre","AT":"Avusturya","CA":"Kanada","AU":"Avustralya",
"BR":"Brezilya","MX":"Meksika","ZA":"Güney Afrika","AE":"Birleşik Arap Emirlikleri",
"SA":"Suudi Arabistan","KR":"Güney Kore","JP":"Japonya","VN":"Vietnam",
"MY":"Malezya","ID":"Endonezya","EG":"Mısır","DZ":"Cezayir","AZ":"Azerbaycan"
}
def normalize(name):
    s=unicodedata.normalize("NFKD",str(name or "")).lower()
    return "".join(x for x in s if not unicodedata.combining(x))
def download(term):
    args={"filter[entity.legalName]":term,"page[size]":65}
    url=API+"?"+urllib.parse.urlencode(args)
    req=urllib.request.Request(url,headers={
        "Accept":"application/vnd.api+json",
        "User-Agent":"EvamechTradeIntelligence/4.1 public legal entity research (https://evamech.com)"
    })
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=35) as rsp:
                obj=json.load(rsp)
            if not isinstance(obj,dict) or not isinstance(obj.get("data"),list):
                raise ValueError("Unexpected GLEIF response")
            return obj["data"]
        except urllib.error.HTTPError as exc:
            if exc.code in (429,500,502,503,504) and attempt<2:
                time.sleep(7+11*attempt)
                continue
            raise
def discover():
    records={}
    errors=[]
    good=0
    for term in TERMS:
        try:
            sample=download(term)
            good+=1
            for row in sample:
                attrs=row.get("attributes") or {}
                entity=attrs.get("entity") or {}
                legal=(entity.get("legalName") or {}).get("name") or ""
                country=(entity.get("legalAddress") or {}).get("country") or ""
                lei=row.get("id")
                status=entity.get("status")
                if not lei or not legal or not country or status!="ACTIVE":continue
                if term.casefold() not in normalize(legal):continue
                address=entity.get("legalAddress") or {}
                records[lei]={
                    "id":"L"+lei,
                    "lei":lei,"name":legal,"country":COUNTRY_NAMES.get(country,country),
                    "country_iso":country,"city":address.get("city"),
                    "region":"GLEIF açık tüzel kişi sicili","segment":"unknown",
                    "processes":[],"evamech_matches":[],
                    "source_url":"https://search.gleif.org/#/record/"+lei,
                    "website":None,"source_class":"gleif_legal_name_research",
                    "confidence":"unqualified_legal_entity_name",
                    "record_type":"UNVERIFIED_NAME_SEARCH_CANDIDATE",
                    "entity_status":status,
                    "evidence":"Firma resmî LEI sicilinde ACTIVE; yalnızca unvanda ilgili kelime görülüyor. Tel/kablo üretimi veya satın alma doğrulanmadı.",
                    "purchasing_evidence":False,
                    "confirmed_supplier":None,
                    "confirmed_price":None,
                    "verified_manufacturer":False
                }
        except Exception as e:
            errors.append({"term":term,"error":type(e).__name__})
        time.sleep(1.1)
    if good==0:
        raise SystemExit("All GLEIF queries failed; previous data preserved")
    old={}
    if DEST.exists():
        try:old=json.loads(DEST.read_text(encoding="utf-8"))
        except (ValueError,OSError):pass
    # When one query fails, retain prior entries instead of dropping them.
    if errors:
        for item in old.get("candidates",[]):
            lei=item.get("lei")
            if lei and lei not in records:records[lei]=item
    result={
      "source":"GLEIF Global LEI Index",
      "checked_at":datetime.now(timezone.utc).isoformat(timespec="seconds"),
      "search_terms":TERMS,"successful_queries":good,"errors":errors,
      "count":len(records),"candidates":sorted(records.values(),key=lambda x:x["name"].casefold()),
      "notice":"Legal name search ONLY. An active LEI is not proof of manufacturing, importing, suppliers, quantities, or prices."
    }
    DEST.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("GLEIF daily discovery",result["count"],"unverified legal-name candidates",good,"successful searches",len(errors),"errors")
if __name__=="__main__":
    discover()
