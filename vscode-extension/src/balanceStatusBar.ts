// SPDX-License-Identifier: MIT

import * as vscode from "vscode";
import { fetchBalance } from "./rustchainApi";

const DEFAULT_REFRESH_SECONDS = 120;
const MIN_REFRESH_SECONDS = 30;

export class BalanceStatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;
  private timer: NodeJS.Timeout | undefined;

  constructor(context: vscode.ExtensionContext) {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 50);
    this.item.command = "rustchain.setMinerId";
    this.item.tooltip = "Click to set your RustChain miner/wallet ID";
    context.subscriptions.push(this.item);
    this.startPolling();
    this.refresh();
  }

  async refresh(): Promise<void> {
    try {
      const config = vscode.workspace.getConfiguration("rustchain");
      const showBalance = config.get<boolean>("showBalance", true);
      if (!showBalance) {
        this.item.hide();
        return;
      }

      const minerId = config.get<string>("minerId", "");
      if (!minerId) {
        this.item.text = "$(wallet) RTC: set wallet";
        this.item.tooltip = "Click to configure your RustChain miner/wallet ID";
        this.item.show();
        return;
      }

      const balance = await fetchBalance(minerId);
      const formatted = balance.amount_rtc.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 6,
      });

      this.item.text = `$(wallet) ${formatted} RTC`;
      this.item.tooltip = `Miner: ${balance.miner_id}\nBalance: ${formatted} RTC\n\nClick to change wallet ID`;
      this.item.show();
    } catch (error) {
      this.item.text = "$(wallet) RTC: offline";
      this.item.tooltip = "Could not reach the RustChain node — click to configure";
      this.item.show();
      console.error("Error fetching balance:", error);
    }
  }

  onConfigChange(): void {
    this.stopPolling();
    this.startPolling();
    this.refresh();
  }

  dispose(): void {
    this.stopPolling();
    this.item.dispose();
  }

  private startPolling(): void {
    const config = vscode.workspace.getConfiguration("rustchain");
    const showBalance = config.get<boolean>("showBalance", true);
    if (!showBalance) {
      return;
    }

    let intervalSec = config.get<number>("balanceRefreshInterval", DEFAULT_REFRESH_SECONDS);
    if (intervalSec < MIN_REFRESH_SECONDS) {
      intervalSec = MIN_REFRESH_SECONDS;
    }

    this.timer = setInterval(() => {
      this.refresh();
    }, intervalSec * 1000);
  }

  private stopPolling(): void {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}