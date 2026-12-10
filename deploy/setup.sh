#!/usr/bin/env bash
# One-time setup on an Ubuntu 24.04 EC2 instance.
# Run from inside the project folder:
#   cd ~/campus-club-directory && bash deploy/setup.sh
#
# Before running: the DynamoDB table "CampusClubs" must exist and the
# EC2 instance must have the IAM role attached (see README.md).

set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"

echo "==> Installing Node.js 22 (if needed)"
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
node -v

echo "==> Installing Nginx (if needed)"
if ! command -v nginx >/dev/null; then
  sudo apt-get update
  sudo apt-get install -y nginx
fi

echo "==> Installing app dependencies"
npm install --omit=dev

echo "==> Configuring the systemd service"
sudo sed "s#/home/ubuntu/campus-club-directory#${APP_DIR}#" \
  deploy/campus-club-directory.service | sudo tee /etc/systemd/system/campus-club-directory.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable campus-club-directory
sudo systemctl restart campus-club-directory

echo "==> Configuring Nginx as a reverse proxy"
sudo cp deploy/nginx-campus-club-directory.conf /etc/nginx/sites-available/campus-club-directory
sudo ln -sf /etc/nginx/sites-available/campus-club-directory /etc/nginx/sites-enabled/campus-club-directory
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

sleep 2
echo "==> Health check"
curl -s http://localhost/api/health || true
echo
echo "Setup complete. Open http://<your-EC2-public-IP> in a browser."
