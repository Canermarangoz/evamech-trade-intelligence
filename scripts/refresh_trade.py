#!/usr/bin/env python3
"""Collect official UN Comtrade annual HS6/world aggregates, never company-level records."""
import datetime as dt
import json
import os
from pathlib import Path
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT=Path(__file__).resolve().parents[1]
OUTPUT=ROOT/"data"/"trade.json"
PRODUCTS={"820720":"Metal çekme / ekstrüzyon haddeleri (HS6 genel)",
"847940":"Halat / kablo yapım makineleri (HS6 genel)",
"847720":"Plastik ekstrüderler (HS6 genel)",
"846310":"Tel / profil çekme tezgahları (HS6 genel)",
"846330":"Tel işleme makineleri (HS6 genel)",
"842129":"Sıvı filtreleme ve arıtma makineleri (HS6 genel)",
"560312":"Sentetik filament dokusuz yüzey 25–70 g/m² (yalnız filtre değil)",
"560313":"Sentetik filament dokusuz yüzey 70–150 g/m² (yalnız filtre değil)",
"560314":"Sentetik filament dokusuz yüzey >150 g/m² (yalnız filtre değil)",
"560392":"Diğer dokusuz yüzey 25–70 g/m² (yalnız filtre değil)",
"560393":"Diğer dokusuz yüzey 70–150 g/m² (yalnız filtre değil)",
"560394":"Diğer dokusuz yüzey >150 g/m² (yalnız filtre değil)",
"591190":"Teknik tekstil eşya (yalnız filtre değil)",
"710510":"Elmas tozu ve kırıntıları (HS6 genel)"}
REPORTERS={"276":"Almanya","616":"Polonya","250":"Fransa","380":"İtalya","792":"Türkiye","156":"Çin","356":"Hindistan","842":"ABD","031":"Azerbaycan","012":"Cezayir"}
# Actual numeric reporter IDs have no leading zeros.
REPORTERS={str(int(k)):v for k,v in REPORTERS.items()}
FLOWS={"M":"İthalat","X":"İhracat"}
YEARS=[dt.datetime.now(dt.timezone.utc).year-2,dt.datetime.now(dt.timezone.utc).year-1]
API="https://comtradeapi.un.org/data/v1/get/C/A/HS"
def now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
def get_data(reporter,year,flow,key):
    query=urllib.parse.urlencode(dict(period=year,reporterCode=reporter,partnerCode=0,
        cmdCode=",".join(PRODUCTS),flowCode=flow,customsCode="C00",
        motCode=0,partner2Code=0,maxRecords=500))
    url=API+"?"+query
    request=urllib.request.Request(url,headers={"Accept":"application/json",
        "User-Agent":"EvamechTradeIntelligence/1.0",
        "Ocp-Apim-Subscription-Key":key})
    payload=None
    for trial in range(3):
        try:
            with urllib.request.urlopen(request,timeout=40) as response:
                payload=json.load(response)
            break
        except urllib.error.HTTPError as exc:
            if exc.code in (429,500,502,503,504) and trial<2:
                delay=(10,25)[trial]
                print("Retry",exc.code,"reporter",reporter,"year",year,"flow",flow,"after",delay,"seconds")
                time.sleep(delay)
                continue
            raise
    if not isinstance(payload,dict) or not isinstance(payload.get("data"),list):
        raise ValueError("Unexpected response shape")
    if payload.get("error"):
        raise ValueError(str(payload["error"])[:100])
    if len(payload["data"])>=500:
        raise ValueError("Result truncated")
    selected={}
    for row in payload["data"]:
        hs=str(row.get("cmdCode",""))
        if hs not in PRODUCTS or str(row.get("reporterCode"))!=reporter:
            continue
        if str(row.get("period"))!=str(year) or str(row.get("flowCode"))!=flow:
            continue
        if str(row.get("partnerCode"))!="0":
            continue
        if str(row.get("partner2Code",0)) not in ("0","None"):
            continue
        if str(row.get("motCode",0)) not in ("0","None"):
            continue
        if str(row.get("customsCode","C00")) not in ("C00","None"):
            continue
        value=row.get("primaryValue")
        if value is None or not isinstance(value,(int,float)) or value<0:
            continue
        if hs in selected:
            raise ValueError("Duplicate aggregate for "+hs)
        selected[hs]=dict(country=REPORTERS[reporter],reporter=reporter,year=year,
            hs=hs,product=PRODUCTS[hs],flow=flow,value_usd=value,
            net_weight_kg=row.get("netWgt"),source_url=url)
    return list(selected.values())

def main():
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    old={}
    if OUTPUT.exists():
        old=json.loads(OUTPUT.read_text(encoding="utf-8"))
    stamp=old.get("last_success")
    if stamp and os.getenv("FORCE_REFRESH")!="1":
        try:
            age=dt.datetime.now(dt.timezone.utc)-dt.datetime.fromisoformat(stamp)
            if age.total_seconds()<6*86400 and set(old.get("products", {}))==set(PRODUCTS) and old.get("query_errors",1)==0:
                print("Recent successful snapshot retained:",stamp)
                return
        except ValueError:
            pass
    key=os.getenv("COMTRADE_API_KEY","").strip()
    if not key:
        raise SystemExit("Missing COMTRADE_API_KEY secret")
    previous={(str(r["reporter"]),str(r["year"]),r["flow"],r["hs"]):r for r in old.get("records",[])}
    errors=[]
    success=0
    for year in YEARS:
        for reporter in REPORTERS:
            for flow in FLOWS:
                try:
                    rows=get_data(reporter,year,flow,key)
                    for key_tuple in [k for k in previous if k[:3]==(reporter,str(year),flow)]:
                        del previous[key_tuple]
                    for row in rows:
                        previous[(reporter,str(year),flow,row["hs"])]=row
                    success+=1
                    print("OK",year,reporter,flow,len(rows))
                except Exception as exc:
                    errors.append(f"{year}/{reporter}/{flow}: {type(exc).__name__} - {str(exc)[:100]}")
                    print("ERROR",errors[-1])
                    if len(errors)>=6 and success==0:
                        break
                time.sleep(1.0)
            if len(errors)>=6 and success==0:
                break
        if len(errors)>=6 and success==0:
            break
    if success==0:
        raise SystemExit("All queries failed. Existing data preserved. "+("; ".join(errors[:3])))
    records=sorted((r for r in previous.values() if int(r["year"]) in YEARS),key=lambda r:(r["year"],r["hs"],r["country"],r["flow"]))
    data=dict(provider="UN Comtrade",type="official_country_aggregate",
        last_success=now(),coverage_years=YEARS,products=PRODUCTS,
        countries=REPORTERS,records=records,query_successes=success,
        query_errors=len(errors),error_examples=errors[:10],
        notice="Aggregated annual country trade statistics, NOT company names or shipment records.")
    OUTPUT.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Saved",len(records),"records;",len(errors),"query errors")

if __name__=="__main__":
    main()
