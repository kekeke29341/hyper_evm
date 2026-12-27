/** @type {import('next').NextConfig} */
const nextConfig = {
  // The app does not use next/image. Turning the optimizer off removes the
  // /_next/image endpoint, which is the attack path for the Next.js image
  // optimization RCE advisories (GHSA-2xp9-vwfh-vxw4, GHSA-2464-fhr4-w9xw)
  // that have no fix on the 14.x line.
  images: { unoptimized: true },
  async redirects() {
    return [{ source: "/liquidity", destination: "/position", permanent: true }];
  },
  transpilePackages: [
    "@wagmi/connectors",
    "@wagmi/core",
    "@metamask/connect-evm",
    "@metamask/connect-multichain",
    "@walletconnect/ethereum-provider",
  ],
  webpack: (config) => {
    config.externals.push("pino-pretty", "lokijs", "encoding");
    config.resolve.fallback = { fs: false, net: false, tls: false };
    return config;
  },
};

export default nextConfig;
