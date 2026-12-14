# Running on a Linux VM

Copy the repository to the machine. You need Docker Engine with Compose v2 and OpenSSL. From the repository root, run `./infrastructure/start.sh`. Nginx accepts requests on loopback port 8080. The Java, Next.js and PostgreSQL containers talk over the internal Compose network. The database port is reachable only inside that network.

For public access, point the DNS name at the VM. In the machine's public HTTPS server, set up a reverse proxy to `http://127.0.0.1:8080`. For example, with Caddy installed and a domain whose DNS records are correct, the configuration is as follows. Replace the example name with your own domain and allow ports 80 and 443 through to the public proxy.

```caddyfile
clinic.example.org {
    reverse_proxy 127.0.0.1:8080
}
```

The containers use the Europe/Sofia time zone for the schedule. Each instance serves the clinic set by the server-side `CLINIC_ID` setting. The demo data is for clinic 1.

```sh
docker compose --env-file .env.school ps
docker compose --env-file .env.school logs --tail=30 api
docker compose --env-file .env.school restart web
curl -fsS http://localhost:8080/health
```

To show that data persists, book an appointment in the calendar. Run `docker compose --env-file .env.school down`, then the same start command you used the first time. Open the date again. PostgreSQL keeps the data in the named volume `school-data`. Keep the generated `.env.school` file between runs as well.
