# ACPlus Backoffice

Private **view-only** ops dashboard for the delivery team.

**Nav:** Activity · Health · Logs · Support  
**UI:** Custom ops design (not a CMS 2.0 clone)  
**Access intent:** Tailscale only · login later · demo open now

## Hard rules

- No background cron / scrapers inside this app — load on open/refresh
- Lightweight DB reads only (connect → read → close)
- **Never write to production/ops databases**
- **Never write to GitHub from the app**
- Repo stays private

## Local run

```bash
cd "D:\Acplus homedashboard"
npm install
npm run dev
```

Open the printed localhost URL → **Enter demo dashboard**.

## Database

- **Production only** (`acp_pro1.3_db`) — no DEV URL in `.env.local`
- **Read-only** (`DATABASE_URL_READONLY`, SELECT only)
- Prod hostname needs Tailscale/VPN DNS (`ENOTFOUND` = network, not app)

## CloudWatch

Configured in env (`CLOUDWATCH_LOG_GROUPS_JSON` + `AWS_REGION` + optional keys):

- `/aws/elasticbeanstalk/acp/servicev2/logs` — ACP Service v2
- `/aws/elasticbeanstalk/acp/service/logs` — ACP Service (legacy)
- `/aws/elasticbeanstalk/acp/dev/logs` — ACP Dev

Need IAM **logs:FilterLogEvents** (and describe) on those groups.

## Context

See `HANDOFF-2026-10-29.md` (domains, PCC, Cognito Lambda).

## Next build slices

1. CloudWatch reliability + event feed  
2. Health PCC/Matrix + Lambdas  
3. Support playbooks  
4. Real auth + Tailscale ACL  

