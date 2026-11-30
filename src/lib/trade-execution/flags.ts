/** Server flags. Off unless the environment sets the value to "1". */
function on(name: string) {
  return process.env[name] === "1";
}

export function tradeFlags() {
  return {
    closeTrade: on("AQ_FLAG_CLOSE_TRADE"),
    execution: on("AQ_FLAG_TRADE_EXECUTION"),
    buyerTrades: on("AQ_FLAG_BUYER_TRADES"),
  };
}
