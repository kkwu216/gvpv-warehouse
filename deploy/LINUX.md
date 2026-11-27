# Linux PM2 + Nginx (new subdomain)

- **Host:** Singapore ECS `47.84.122.148` (`iZt4n6g1wo83wz41tyan4eZ`)
- **App root:** `/var/www/gvpv-warehouse-v2`
- **PM2:** `gvpv-warehouse-v2` on port **3001**
- **GitHub:** https://github.com/kkwu216/gvpv-warehouse
- **Public URL:** https://gvpv.goodview.beer (Let's Encrypt; auto-renew via certbot timer)

## DNS

**A** record: `gvpv.goodview.beer` → `47.84.122.148` (configured).

## One-time server setup

1. Create Postgres database (e.g. `gvpv_warehouse`) and set `DATABASE_URL` in `.env`.
2. `openssl rand -hex 32` → `GVPV_AUTH_SECRET`.
3. Clone repo to `/var/www/gvpv-warehouse-v2` and copy `.env.example` → `.env`.
4. Run `bash deploy/server-bootstrap.sh`.

## Updates

```bash
cd /var/www/gvpv-warehouse-v2
git pull
npm ci
npm run build
pm2 restart gvpv-warehouse-v2
```