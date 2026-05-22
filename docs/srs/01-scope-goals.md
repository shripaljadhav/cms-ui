[← SRS index](README.md)

## 1) Scope & goals

### 1.1 Product scope

Build an **enterprise-grade multi-tenant OTT CMS** that supports:

- **VOD** (movies, series, episodes)
- **Live** (channels, EPG, catchup/DVR policies)
- **FAST** (virtual channels, scheduling, ad break templates)
- **UGC/Creator** (uploads, moderation workflow, policy checks)
- **Monetization configuration** (SVOD/TVOD/AVOD/hybrid, coupons, tax/invoicing config, SSAI config)
- **Insights** (QoE + revenue intelligence)
- **Platform ops** (webhooks, integrations, feature flags, tenant management)

### 1.2 Non-goals (explicit)

- Consumer apps (end-user playback apps) are out of scope except for **playback decision APIs**.
- CDN selection, ad server, and DRM license service can be abstracted behind adapters; local equivalents may be used in dev.

### 1.3 Success criteria (business)

- Can support enterprise onboarding: **SSO**, governance, compliance reporting.
- Can support both **India** and global needs (GST/VAT readiness, multilingual ops, regional compliance).
- Can be sold as: **white-label platform** + modular add-ons (FAST, SSAI governance, AI ops).

---

