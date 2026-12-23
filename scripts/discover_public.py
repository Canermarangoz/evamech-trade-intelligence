#!/usr/bin/env python3
"""Free and conservative candidate discovery from Wikimedia category pages.

Produces a RESEARCH QUEUE only. Membership in the Wikimedia category does
not prove current production, shipments, purchases or product demand.
"""
import datetime as dt
import hashlib
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "discovery_queue.json"
API = "https://en.wikipedia.org/w/api.php"
CATEGORY = "Category:Wire and cable manufacturers"
BLOCK = ("list of ", "historic district", "cable carrier", "machine shop",
         "international cablemakers federation", "cable manufacture in london")
HEADERS = {"Accept":"application/json",
           "User-Agent":"EvamechTradeIntelligence/4.0 (public-source candidate research; https://evamech.com)"}

def request(params):
    url=API+"?"+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers=HEADERS)
    with urllib.request.urlopen(req,timeout=35) as rsp:
        return json.load(rsp)

def main():
    current=json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    seen=set()
    rows=[]
    continuation=None
    for _ in range(5):
        params={"action":"query","list":"categorymembers","cmtitle":CATEGORY,
                "cmtype":"page","cmlimit":"100","format":"json","formatversion":"2"}
        if continuation:
            params["cmcontinue"]=continuation
        data=request(params)
        for entry in data.get("query",{}).get("categorymembers",[]):
            name=str(entry.get("title","")).strip()
            if not name or name.lower().startswith(BLOCK):continue
            if name.casefold() in seen:continue
            seen.add(name.casefold())
            url="https://en.wikipedia.org/wiki/"+urllib.parse.quote(name.replace(" ","_"))
            rows.append(dict(
                id="W"+hashlib.sha1(name.casefold().encode("utf-8")).hexdigest()[:11],
                name=name,country="Ülke teyidi gerekli",region="Araştırma havuzu",
                segment="unknown",processes=[],evamech_matches=[],
                source_url=url,website=None,source_class="wikimedia_category_lead",
                record_type="unverified_wikimedia_candidate",
                confidence="requires_manual_verification",verified_on=None,
                purchasing_evidence=False,confirmed_supplier=None,confirmed_price=None,
                evidence="Wikipedia sektör kategorisinde yer alan isim. Güncel faaliyeti, ürün grubu ve fabrika bilgisi doğrulanmadı."
            ))
        continuation=data.get("continue",{}).get("cmcontinue")
        if not continuation:break
        time.sleep(1.0)
    if not rows:
        raise SystemExit("No useful Wikimedia candidates; previous snapshot preserved")
    payload={"version":1,"source_url":"https://en.wikipedia.org/wiki/Category:Wire_and_cable_manufacturers",
       "last_updated":dt.datetime.now(dt.timezone.utc).isoformat(),
       "attribution":"Source: Wikipedia, CC BY-SA. Unverified sector category, NOT operating manufacturers or confirmed importers.",
       "count":len(rows),"candidates":rows}
    OUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Discovered",len(rows),"names requiring manual verification")

if __name__ == "__main__":
    main()
