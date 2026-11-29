# Listing Tara Nirnay in the official MCP Registry

The registry (registry.modelcontextprotocol.io) is the public catalogue AI apps use to discover MCP servers.
Our listing is `server.json` in this folder: name `com.taranirnay/tara-nirnay`, pointing at `https://taranirnay.com/mcp`.
Ownership of the `com.taranirnay` name is proven with a DNS TXT record on taranirnay.com.

Run these in PowerShell from the `astro-web` folder.

## 1. Install mcp-publisher (once)

```powershell
$arch = if ([System.Runtime.InteropServices.RuntimeInformation]::ProcessArchitecture -eq 'Arm64') { 'arm64' } else { 'amd64' }
Invoke-WebRequest -Uri "https://github.com/modelcontextprotocol/registry/releases/latest/download/mcp-publisher_windows_$arch.tar.gz" -OutFile mcp-publisher.tar.gz
tar xf mcp-publisher.tar.gz mcp-publisher.exe; Remove-Item mcp-publisher.tar.gz
.\mcp-publisher.exe --help
```

`mcp-publisher.exe` is ignored by git. Keep it here, or move it to a folder on your PATH.

## 2. Create the ownership key (once)

```powershell
node scripts/mcp-registry-key.mjs
```

It saves the private key to `C:\Users\<you>\keys\mcp-registry-key.hex` (keep it secret, outside the project)
and prints a line like `v=MCPv1; k=ed25519; p=...`.

## 3. Add the TXT record at Hostinger

hPanel → Domains → taranirnay.com → DNS / Nameservers → Add record:
- Type: TXT
- Name: `@`
- Value: the `v=MCPv1; k=ed25519; p=...` line from step 2

Other TXT records (for example ChatGPT's domain verification) can stay; several are allowed.
Check it is live (can take a few minutes to an hour):

```powershell
Resolve-DnsName -Type TXT taranirnay.com | Select-Object -ExpandProperty Strings
```

## 4. Log in and publish

```powershell
.\mcp-publisher.exe login dns --domain=taranirnay.com --private-key-file="$env:USERPROFILE\keys\mcp-registry-key.hex"
.\mcp-publisher.exe validate ai\mcp-registry\server.json
.\mcp-publisher.exe publish ai\mcp-registry\server.json
```

Check the listing:

```powershell
curl.exe "https://registry.modelcontextprotocol.io/v0.1/servers?search=com.taranirnay/tara-nirnay"
```

## Updating the listing later

Change `description` (max 100 characters) or bump `version` in `server.json`, then run `login` and `publish` again.
A published version can't be overwritten, so always increase `version`.
