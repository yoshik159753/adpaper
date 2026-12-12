import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // フロントのみ(自前サーバーなし)の方針。静的ファイルとして書き出す。
  output: "export",
  // Dropbox のリダイレクト URI を末尾スラッシュ付きで固定するため。
  trailingSlash: true,
};

export default nextConfig;
