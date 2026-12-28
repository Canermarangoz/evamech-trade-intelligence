#!/usr/bin/env python3
"""Build a daily, honest operations status for the public Evamech trade research site.

No private accounts, pricing, or customer notes belong in this file.
"""
from datetime import datetime, timezone, timedelta
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"data"
OUT=DATA/"operations.json"
TR=timezone(timedelta(hours=3))

def read(name):
    path=DATA/name
    if not path.exists():
        return {}
    try:
        obj=json.loads(path.read_text(encoding="utf-8"))
        return obj if isinstance(obj,dict) else {}
    except (json.JSONDecodeError,OSError):
        return {}

def timeinfo(value):
    if not value:
        return dict(timestamp=None,age_days=None)
    try:
        d=datetime.fromisoformat(str(value).replace("Z","+00:00"))
        if d.tzinfo is None:
            d=d.replace(tzinfo=timezone.utc)
        days=max(0,(datetime.now(timezone.utc)-d).total_seconds()/86400)
        return dict(timestamp=d.astimezone(timezone.utc).isoformat(),age_days=round(days,1))
    except (ValueError,TypeError):
        return dict(timestamp=None,age_days=None)

def quality(when,max_days):
    t=timeinfo(when)
    if t["age_days"] is None:return "not_run"
    if t["age_days"]>max_days:return "needs_check"
    return "checked_recently"

def source(name,obj,stamp,count,max_days=8,kind=None,errors=None):
    t=timeinfo(stamp)
    return dict(id=name,record_type=kind or name,records=count,checked_at=t["timestamp"],
       age_days=t["age_days"],status=quality(stamp,max_days),error_count=errors if errors is not None else None)

def unique(values):
    return sorted({str(v) for v in values if v is not None})

def main():
    DATA.mkdir(exist_ok=True)
    now=datetime.now(timezone.utc)
    today=now.astimezone(TR).date().isoformat()
    trade=read("trade.json");bilateral=read("bilateral.json");reg=read("registry.json");monthly=read("monthly.json")
    company=read("companies.json");market=read("global_leads.json")
    shipments=read("shipments.json");relations=read("relations.json")
    wikimedia=read("discovery_queue.json");lei=read("lei_discovery.json")
    old=read("operations.json")
    companies=(company.get("companies") or [])
    markets=(market.get("candidates") or [])
    docs=(shipments.get("records") or [])
    confirmed_docs=[r for r in docs if r.get("importer") and r.get("supplier")]
    sources=[
       source("comtrade_countries",trade,trade.get("last_success"),len(trade.get("records") or []),
           max_days=8,kind="annual_country_HS_aggregate",errors=trade.get("query_errors")),
       source("comtrade_partners",bilateral,bilateral.get("last_success"),len(bilateral.get("records") or []),
           max_days=9,kind="annual_country_partner_HS_aggregate",errors=len(bilateral.get("errors") or [])),
       source("comtrade_monthly",monthly,monthly.get("last_success"),len(monthly.get("records") or []),
           max_days=3,kind="monthly_country_HS_aggregate",errors=len(monthly.get("query_errors") or [])),
       source("company_registry",reg,reg.get("checked_at"),len(reg.get("records") or []),
           max_days=9,kind="legal_entity_matches_only",errors=len(reg.get("failed_searches") or [])),
       source("sector_directory",market,market.get("refreshed_at"),len(markets),
           max_days=120,kind="manually_curated_public_manufacturers"),
       source("company_profiles",company,company.get("checked_at"),len(companies),
           max_days=120,kind="manually_reviewed_company_profiles"),
       source("public_shipment_samples",shipments,shipments.get("checked_at"),len(docs),
           max_days=120,kind="public_partial_shipment_previews"),
       source("wikimedia_research",wikimedia,wikimedia.get("last_updated"),len(wikimedia.get("candidates") or []),
           max_days=3,kind="UNVERIFIED_RESEARCH_NAMES"),
       source("lei_research",lei,lei.get("checked_at"),len(lei.get("candidates") or []),
           max_days=3,kind="UNVERIFIED_LEGAL_NAME_CANDIDATES"),
    ]
    ids={
      "curated":unique([str(x.get("id") or x.get("name")) for x in markets]),
      "company_profiles":unique([str(x.get("id") or x.get("name")) for x in companies]),
      "shipments":unique([str(x.get("id") or x.get("bill_of_lading")) for x in docs]),
      "wikimedia":unique([str(x.get("name")) for x in wikimedia.get("candidates") or []]),
      "lei":unique([str(x.get("lei") or x.get("name")) for x in lei.get("candidates") or []])
    }
    if old.get("seen_ids"):
        new={name:[x for x in ids[name] if x not in set(old["seen_ids"].get(name,[]))] for name in ids}
    else:
        new={name:[] for name in ids}  # On first boot do not claim the existing database was added today.
    named={
      "curated":{str(x.get("id") or x.get("name")):x for x in markets},
      "company_profiles":{str(x.get("id") or x.get("name")):x for x in companies},
      "shipments":{str(x.get("id") or x.get("bill_of_lading")):x for x in docs},
      "wikimedia":{str(x.get("name")):x for x in wikimedia.get("candidates") or []},
      "lei":{str(x.get("lei") or x.get("name")):x for x in lei.get("candidates") or []}
    }
    def describe(group,record_id):
        row=named.get(group,{}).get(record_id,{})
        display=row.get("name") or row.get("product_description") or record_id
        return {"name":str(display),"id":record_id,"country":row.get("country"),
                "source_url":row.get("source_url")}
    report_new={k:{"count":len(values),
                   "sample":[describe(k,x) for x in values[:20]]} for k,values in new.items()}
    old_history=[x for x in old.get("change_history",[]) if isinstance(x,dict)]
    recent=[x for x in old_history if (today>=str(x.get("date","")) and (datetime.fromisoformat(today).date()-datetime.fromisoformat(str(x.get("date",today))).date()).days<=30)]
    additions=[{"date":today,"group":group,"count":len(values),
                "sample":[describe(group,x) for x in values[:30]]}
               for group,values in new.items() if values]
    history=(recent+additions)[-150:]
    # Preserve the first newly imported legal-name research batch in the
    # history even if the dashboard format was upgraded after its first run.
    lei_stamp=str(lei.get("checked_at") or "")[:10]
    if not history and lei_stamp==today and ids.get("lei"):
        history=[{"date":today,"group":"lei","count":len(ids["lei"]),
                  "sample":[describe("lei",x) for x in ids["lei"][:30]],
                  "note":"Initial research-index import. These are NOT newly established companies or verified manufacturers."}]
    alerts=[]
    for item in sources:
        if item["status"]=="needs_check":
            alerts.append(dict(severity="warning",source_id=item["id"],message="Kaynak kontrol tarihi eski; veriler güncel kabul edilmemeli."))
        if item["status"]=="not_run":
            alerts.append(dict(severity="warning",source_id=item["id"],message="Bu kaynak için başarılı otomatik kontrol kaydı henüz yok."))
        if item["error_count"]:
            alerts.append(dict(severity="warning",source_id=item["id"],message="Bazı kaynak sorguları hata vermiş; kapsam eksik olabilir."))
    snapshot={
      "version":1,
      "generated_at":now.isoformat(timespec="seconds"),
      "generated_date_tr":today,
      "status_definition":"Checked recently means automation successfully queried/saved a snapshot. It does NOT mean new import-export transactions were published today.",
      "counts":{
        "curated_public_firms":len(markets),
        "additional_public_profiles":len(companies),
        "curated_countries":len({x.get("country") for x in markets if x.get("country")}),
        "official_country_aggregates":len(trade.get("records") or []),
        "official_bilateral_aggregates":len(bilateral.get("records") or []),
        "official_monthly_aggregates":len(monthly.get("records") or []),
        "open_shipment_previews":len(docs),
        "named_parties_shipment_previews":len(confirmed_docs),
        "public_relation_overviews":len(relations.get("links") or []),
        "unverified_research_names":len(wikimedia.get("candidates") or [])+len(lei.get("candidates") or []),
      },
      "sources":sources,
      "new_since_previous_snapshot":report_new,
      "change_history":history,
      "alerts":alerts,
      "seen_ids":ids,
      "limitations":[
        "UN Comtrade does not report company names, invoice prices or individual purchase orders.",
        "Manufacturer directory matches are prospect candidates, not evidence of purchases.",
        "The shipment sample collection is incomplete and may be historical.",
        "Private customer information remains exclusively in the local encrypted CRM."
      ]
    }
    OUT.write_text(json.dumps(snapshot,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Daily status generated",today,snapshot["counts"],"alerts",len(alerts))

if __name__=="__main__":
    main()
