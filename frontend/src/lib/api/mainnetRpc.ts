/**
 * HyperEVM mainnet RPCs for server routes, in order of preference. The official endpoint allows
 * ~100 req/min per IP and Vercel egress IPs are shared, so a single endpoint fails intermittently.
 * Each of these serves eth_call, eth_getTransactionReceipt and eth_getLogs (max 1000 blocks).
 */
export const MAINNET_SERVER_RPCS = [
  "https://rpc.hyperliquid.xyz/evm",
  "https://rpc.hypurrscan.io",
  "https://hyperliquid-json-rpc.stakely.io",
];
