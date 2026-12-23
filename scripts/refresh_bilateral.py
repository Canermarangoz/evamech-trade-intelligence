#!/usr/bin/env python3
"""Source-checked country-to-country UN Comtrade aggregates, no company or invoice prices."""
import datetime as dt
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/"data"/"bilateral.json"
BASE="https://comtradeapi.un.org/data/v1/get/C/A/HS"
REPORTERS={"276":"Almanya","616":"Polonya","792":"Türkiye","380":"İtalya","842":"ABD"}
PRODUCTS={"820720":"Metal çekme / ekstrüzyon haddeleri",
          "847940":"Halat / kablo yapım makineleri",
          "847720":"Plastik ekstrüderler",
          "846310":"Tel/metal çekme tezgahları",
          "842129":"Sıvı filtrasyon makineleri (genel)",
          "560312":"Filament dokusuz yüzey 25–70 g/m² (genel)",
          "560313":"Filament dokusuz yüzey 70–150 g/m² (genel)",
          "560393":"Diğer dokusuz yüzey 70–150 g/m² (genel)",
          "591190":"Teknik tekstil eşya (genel)",
          "710510":"Elmas tozu/kırıntıları (genel)"}
# Deliberately bounded and auditable partner coverage; not the complete world.
PARTNERS={"12":"Cezayir","31":"Azerbaycan","36":"Avustralya","56":"Belçika","124":"Kanada","156":"Çin","250":"Fransa","276":"Almanya","356":"Hindistan","380":"İtalya","392":"Japonya","410":"Güney Kore","484":"Meksika","504":"Fas","616":"Polonya","643":"Rusya","702":"Singapur","704":"Vietnam","724":"İspanya","752":"İsveç","784":"Birleşik Arap Emirlikleri","788":"Tunus","792":"Türkiye","826":"Birleşik Krallık","842":"ABD"}
YEAR=dt.datetime.now(dt.timezone.utc).year-1
def stamp():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
def fetch(reporter, codes, flow, key):
    params=dict(period=YEAR,reporterCode=reporter,partnerCode=",".join(PARTNERS),
       cmdCode=",".join(codes),flowCode=flow,partner2Code="0",motCode="0",
       customsCode="C00",maxRecords=500)
    url=BASE+"?"+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={"Accept":"application/json",
         "User-Agent":"EvamechTradeIntelligence/3.0",
         "Ocp-Apim-Subscription-Key":key})
    payload=None
    for trial in range(3):
        try:
            with urllib.request.urlopen(req,timeout=50) as response:
                payload=json.load(response)
            break
        except urllib.error.HTTPError as exc:
            if exc.code in (429,502,503,504) and trial<2:
                delay=[7,19][trial]
                print("Retry",exc.code,reporter,codes,flow,delay,"sec")
                time.sleep(delay)
                continue
            raise
    if not isinstance(payload,dict) or not isinstance(payload.get("data"),list):
        raise ValueError("API response missing data array")
    if payload.get("error"):
        raise ValueError("API error: "+str(payload["error"])[:160])
    if len(payload["data"])>=500 or int(payload.get("count",0) or 0)>500:
        raise ValueError("Result at 500 row limit; never trust truncated coverage")
    result={}
    for item in payload["data"]:
        partner=str(item.get("partnerCode",0))
        if partner in ("0","None","") or str(item.get("reporterCode"))!=reporter:
            continue
        code=str(item.get("cmdCode"))
        if code not in codes or str(item.get("flowCode"))!=flow or str(item.get("period"))!=str(YEAR):
            continue
        if str(item.get("partner2Code",0))!="0" or str(item.get("motCode",0))!="0":
            continue
        if str(item.get("customsCode","C00"))!="C00":
            continue
        val=item.get("primaryValue")
        if isinstance(val,bool) or not isinstance(val,(int,float)) or val<0:
            continue
        kg=item.get("netWgt")
        if not isinstance(kg,(int,float)) or kg<=0:kg=None
        qty=item.get("qty")
        if not isinstance(qty,(int,float)) or qty<=0:qty=None
        average=round(val/kg,4) if kg else None
        k=(reporter,str(YEAR),flow,code,partner)
        if k in result:raise ValueError("Non-unique partner aggregate: "+repr(k))
        result[k]=dict(country=REPORTERS[reporter],reporter_code=reporter,
           partner_country=PARTNERS.get(partner) or str(item.get("partnerDesc") or "Bilinmeyen / kod "+partner),
           partner_code=partner,year=YEAR,flow=flow,hs=code,product=PRODUCTS[code],
           value_usd=val,net_weight_kg=kg,quantity=qty,
           quantity_unit=item.get("qtyUnitAbbr"),average_usd_per_kg=average,
           source_url=url,kind="official_country_partner_aggregate",
           disclaimer="Tutar/kg bir dönem ortalamasıdır; ticari fatura veya sevkiyat fiyatı değildir.")
    return result

def main():
    key=os.getenv("COMTRADE_API_KEY","").strip()
    if not key:raise SystemExit("COMTRADE_API_KEY is missing")
    DEST.parent.mkdir(parents=True,exist_ok=True)
    old=json.loads(DEST.read_text(encoding="utf8")) if DEST.exists() else {}
    last=old.get("last_success")
    if last and os.getenv("FORCE_REFRESH")!="1":
        try:
            if (dt.datetime.now(dt.timezone.utc)-dt.datetime.fromisoformat(last)).total_seconds()<6*86400 and set(old.get('tracked_codes',[]))==set(PRODUCTS) and not old.get('errors',[]):
                print("Valid weekly snapshot exists:",last)
                return
        except ValueError: pass
    rows={}
    for x in old.get("records",[]):
        k=(str(x["reporter_code"]),str(x["year"]),x["flow"],x["hs"],str(x["partner_code"]))
        rows[k]=x
    successes,errors=[],[]
    chunks=[list(PRODUCTS)[i:i+5] for i in range(0,len(PRODUCTS),5)]
    for rep in REPORTERS:
        for flow in ("M","X"):
            for codes in chunks:
                try:
                    new=fetch(rep,codes,flow,key)
                    for k in [k for k in rows if k[:3]==(rep,str(YEAR),flow) and k[3] in codes]:
                        del rows[k]
                    rows.update(new)
                    successes.append(dict(reporter=rep,codes=codes,flow=flow,count=len(new)))
                    print("OK",YEAR,rep,codes,flow,len(new))
                except Exception as e:
                    errors.append(dict(reporter=rep,codes=codes,flow=flow,error=type(e).__name__+": "+str(e)[:130]))
                    print("WARN",YEAR,rep,codes,flow,type(e).__name__,str(e)[:130])
                time.sleep(2.0)
    if not successes:
        raise SystemExit("No successful requests: existing snapshot preserved")
    if not rows:
        raise SystemExit("No partner rows returned; empty snapshot NOT published")
    data=dict(provider="UN Comtrade",type="official_bilateral_aggregates",
      last_success=stamp(),reference_year=YEAR,partner_scope="Selected 25 trade partner codes; not worldwide coverage",partner_codes=list(PARTNERS),tracked_codes=list(PRODUCTS),records=sorted(
      (r for r in rows.values() if int(r["year"])==YEAR),
      key=lambda r:(r["hs"],r["flow"],r["country"],-r["value_usd"])),
      successful_queries=successes,errors=errors,
      notice="Country-to-country HS totals; no firms, shipments, invoice prices, or dates.")
    DEST.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    print("Saved",len(data["records"]),"bilateral rows;",
          len(successes),"successful queries;",len(errors),"errors")

if __name__=="__main__":
    main()
