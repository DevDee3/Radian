/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pg", "@stellar/stellar-sdk"],
  transpilePackages: ["@radian/stellar-sdk"],
  poweredByHeader: false,
};
export default nextConfig;
