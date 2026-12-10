# AIDT 零停机发布流程规范（当前仅发布 macOS）

1. **当前阶段仅发布 macOS 版本**（Windows CI 已改为手动 `workflow_dispatch`，推送代码不再触发 30 分钟 Windows 构建；Windows 下载链接在 `latest.json` 与 `workspacex.cn` 中继续保留上一个已验证的阿里云 OSS 版本，确保双端均返回 HTTP 200）。
2. **发布顺序（零停机门禁）**：
   - 运行 `bash macos/build-dmg.sh` 生成签名版 `AIDT-X.Y.Z-arm64.dmg` 与 `.sha256`；
   - 上传 `.dmg` 与 `.sha256` 到阿里云 OSS 杭州（`-e oss-cn-hangzhou.aliyuncs.com`）；
   - `curl -fsIL` 验证 `.dmg` 与 `.sha256` 返回 **HTTP 200** 后，再更新 `oss://cn-boardx/aidt/latest.json`（保留现有 `windows` OSS 字段不变）；
   - 推送代码与 Tag `vX.Y.Z`，创建 GitHub Release `vX.Y.Z`；
   - 更新 WorkspaceX 官网 macOS 链接至 `X.Y.Z`（保持 Windows 链接指向已验证的 OSS 版本）并部署至阿里云 ESA 生产环境。
