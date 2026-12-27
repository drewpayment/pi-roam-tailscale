# Tailscale for Pi Roam

Reach your [Pi Roam](https://pi.dev) from your other devices over [Tailscale](https://tailscale.com), without a Radius
account. A switch in the sidebar forwards Pi over your tailnet with `tailscale serve`, and a QR code puts Pi on your
phone's Home Screen as an app that stays signed in.

- **One switch**, under Search in the sidebar and in Global → Settings → Tailscale.
- **HTTPS on your tailnet only**, at `https://<machine>.<tailnet>.ts.net:8443`. Never Tailscale Funnel.
- **Nothing to configure in Pi:** it answers at that name while the switch is on, and invite and sign-in links open there.

## Requirements

- Pi Roam 1.12 or newer.
- Tailscale, connected, on the machine Pi runs on.
- [MagicDNS and HTTPS certificates](https://tailscale.com/kb/1153/enabling-https) on for your tailnet.

Tested on macOS. On Linux, tested as far as installing and loading in Pi. Windows is untested; `tailscale` must be on
the PATH there.

## Install

```sh
pi-roam plugin install git:github.com/drewpayment/pi-roam-tailscale
```

Or paste `git:github.com/drewpayment/pi-roam-tailscale` into **Add plugin** on Pi's Plugins page. As every Pi Roam
plugin, it runs with full access to your Pi: read the code first.

### On Linux

Tailscale lets only root change `serve` until you name an operator. Once, as the user Pi runs as:

```sh
sudo tailscale set --operator=$USER
```

### On a machine without a screen

The first sign-in needs a browser that reaches Pi, and the switch isn't on yet. Tunnel over SSH from your computer:

```sh
ssh -L 8799:127.0.0.1:8799 you@server   # leave it open
pi-roam login --link                    # in that session: prints a one-time link
```

Open the link on your computer and turn the switch on; the tunnel is no longer needed. If your computer runs a Pi of its
own on port 8799, tunnel from another port (`-L 8800:127.0.0.1:8799`) and change the port in the link to match.

## On a phone's Home Screen

1. With the switch on, press **Tailscale** in the sidebar, then **Set up a phone**.
2. Scan the code with the phone, which must be connected to Tailscale, and open it in Safari (iPhone).
3. **Share → Add to Home Screen.**
4. Open the new icon within 10 minutes. It signs itself in, and goes straight to Pi from then on.

The code signs in whoever uses it as you, once: don't share it. An app added from any other page of Pi starts signed out,
because iOS keeps an app's storage apart from Safari's. If the code ran out, the app asks for a new sign-in link.

## Good to know

- Only a person who is Admin of Pi turns the switch; agents can't. People still sign in to Pi.
- It changes port 8443 only, and never one that forwards elsewhere or is open to the internet. Other `tailscale serve`
  ports stay. The port is fixed for now.
- Tailscale keeps the forward, also across restarts. Pi asks Tailscale every 30 seconds, so a change made in a terminal
  shows within that time.
- Turn the switch off before removing the plugin, or Tailscale goes on forwarding. By hand:
  `tailscale serve --https=8443 off`.
- The first visit may wait while Tailscale gets a certificate.
- The phone setup uses an address of Pi Roam's own sign-in that is not part of its plugin API: an update of Pi Roam may
  break it.

## When the switch is greyed out

Press its name, **Tailscale**: its Settings say why.

| It says | Do |
| --- | --- |
| Tailscale isn't connected | Connect it: open the app, or `sudo tailscale up` |
| HTTPS certificates are off | Turn them on in the Tailscale admin console, under DNS |
| Port 8443 is already used | Free it: `tailscale serve --https=8443 off` |
| Access denied (after a press, on Linux) | `sudo tailscale set --operator=$USER` |

With no Tailscale on the machine, the sidebar has no switch.

## Develop

```sh
npm install --ignore-scripts
npm run check
npm test
npm run test:page   # needs Chrome or Chromium
```

Tests never change the machine's Tailscale; the page tests read its status.

## License

[MIT](LICENSE)
