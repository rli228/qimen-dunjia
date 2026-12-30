/**
 * 本地模型（Ollama）是否可用。
 *
 * OllamaBackend 在服务端发请求，127.0.0.1 指的是跑 Next 的那台机器 ——
 * 部署到 Vercel 后那是 Vercel 自己的容器，上面没有 Ollama，这个选项必然失败。
 *
 * 构建期求值一次，经 `env` 内联进客户端与服务端两侧，保证 UI 与路由判断一致。
 */
function isLocalModelEnabled() {
  return !process.env.VERCEL;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    LOCAL_MODEL_ENABLED: isLocalModelEnabled() ? '1' : '',
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
