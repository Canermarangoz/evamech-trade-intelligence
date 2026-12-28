#!/usr/bin/env python3
"""Free UN Comtrade monthly HS6 country aggregates.

No individual importers/exporters or actual invoice unit prices are supplied.
Missing months are missing reporting, never implied zero trade.
"""
from datetime import datetime,timezone
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
OUTPUT=ROOT/"data"/"monthly.json"
API="https://comtradeapi.un.org/data/v1/get/C/M/HS"
REPORTERS={"792":"Türkiye","276":"Almanya","616":"Polonya","380":"İtalya",
           "250":"Fransa","842":"ABD","356":"Hindistan","156":"Çin"}
PRODUCTS=["820720","847940","847720","846310","842129","560312","560313","560314","560392","560393","560394","591190","710510","846330"]

def months_back(count=6):
    now=datetime.now(timezone.utc)
    months=[]
    for i in range(1,count+1):
        zero=now.year*12+(now.month-1)-i
        y=zero//12
        m=zero%12+1
        months.append(f"{y:04d}{m:02d}")
    return months

def fetch(key,reporter,period,flow):
    query=urllib.parse.urlencode(dict(period=period,reporterCode=reporter,
        partnerCode=0,cmdCode=",".join(PRODUCTS),flowCode=flow,
        customsCode="C00",partner2Code=0,motCode=0,maxRecords=500))
    url=API+"?"+query
    req=urllib.request.Request(url,headers={"Ocp-Apim-Subscription-Key":key,
        "Accept":"application/json","User-Agent":"EvamechTradeIntelligence/4.1"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=45) as response:
                data=json.load(response)
            break
        except urllib.error.HTTPError as exc:
            if exc.code in (429,500,502,503,504) and attempt<2:
                time.sleep(8+14*attempt)
                continue
            raise
    if not isinstance(data,dict) or not isinstance(data.get("data"),list):
        raise ValueError("Invalid UN Comtrade monthly response")
    if data.get("error"):
        raise ValueError(str(data["error"])[:180])
    if len(data["data"])>=500:
        raise ValueError("Truncation risk: 500-row boundary")
    selected={}
    for r in data["data"]:
        if str(r.get("reporterCode"))!=reporter or str(r.get("period"))!=period:continue
        if str(r.get("partnerCode"))!="0" or str(r.get("flowCode"))!=flow:continue
        if str(r.get("partner2Code",0))!="0" or str(r.get("motCode",0))!="0":continue
        if str(r.get("customsCode","C00"))!="C00":continue
        hs=str(r.get("cmdCode",""))
        if hs not in PRODUCTS:continue
        value=r.get("primaryValue")
        if isinstance(value,bool) or not isinstance(value,(int,float)) or value<0:continue
        kg=r.get("netWgt")
        kg=kg if isinstance(kg,(int,float)) and kg>0 else None
        if hs in selected:raise ValueError("Duplicate monthly HS aggregate "+hs)
        selected[hs]={
          "reporter":reporter,"country":REPORTERS[reporter],"period":period,
          "hs":hs,"flow":flow,"value_usd":value,"net_weight_kg":kg,
          "average_usd_kg":round(value/kg,4) if kg else None,
          "source_url":url,"record_type":"official_monthly_country_aggregate",
          "notice":"Country-level monthly HS total; not company purchases or invoice prices."
        }
    return list(selected.values())

def main():
    key=os.getenv("COMTRADE_API_KEY","").strip()
    if not key:raise SystemExit("Missing COMTRADE_API_KEY")
    OUTPUT.parent.mkdir(exist_ok=True)
    old=json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
    last=old.get("last_success")
    if last and os.getenv("FORCE_REFRESH")!="1":
        try:
            if (datetime.now(timezone.utc)-datetime.fromisoformat(last)).total_seconds()<20*3600:
                print("Recent snapshot retained; no extra quota used.")
                return
        except ValueError:pass
    periods=months_back()
    saved={}
    for row in old.get("records",[]):
        if row.get("period") in periods and str(row.get("reporter")) in REPORTERS and row.get("hs") in PRODUCTS:
            k=(row["reporter"],row["period"],row["flow"],row["hs"])
            saved[k]=row
    successful=[]
    errors=[]
    # First run and Mondays: backfill all six months. On other days, check
    # the latest two months only; this stays under the free API quota.
    initial=not bool(old.get("records"))
    full=initial or datetime.now(timezone.utc).weekday()==0
    months_to_query=periods if full else periods[:2]
    for reporter in REPORTERS:
        for period in months_to_query:
            for flow in ("M","X"):
                try:
                    rows=fetch(key,reporter,period,flow)
                    for k in [k for k in saved if k[:3]==(reporter,period,flow)]:del saved[k]
                    for row in rows:saved[(reporter,period,flow,row["hs"])]=row
                    successful.append({"reporter":reporter,"period":period,"flow":flow,"rows":len(rows)})
                    print("OK",reporter,period,flow,len(rows))
                except Exception as e:
                    errors.append({"reporter":reporter,"period":period,"flow":flow,"error":type(e).__name__})
                    print("WARN",reporter,period,flow,type(e).__name__)
                time.sleep(1.05)
    if not successful:
        raise SystemExit("No successful monthly queries; existing snapshot preserved.")
    body={"provider":"UN Comtrade","type":"official_monthly_country_aggregate",
          "last_success":datetime.now(timezone.utc).isoformat(timespec="seconds"),
          "periods":periods,"reporters":REPORTERS,"hs_codes":PRODUCTS,
          "refresh_scope":"six-month-backfill" if full else "latest-two-months",
          "successful_queries":len(successful),"query_errors":errors,
          "records":sorted(saved.values(),key=lambda x:(x["period"],x["reporter"],x["hs"],x["flow"])),
          "notice":"Only country HS monthly aggregates. Some country-months are not yet published. No company names or invoice prices."}
    OUTPUT.write_text(json.dumps(body,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Saved",len(body["records"]),"monthly aggregates; errors",len(errors))

if __name__=="__main__":
    main()
