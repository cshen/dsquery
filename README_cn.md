# DeepSeek URL Query — Chrome 扩展

一个轻量级 Chrome 扩展，让你可以像 Google 搜索一样，直接通过地址栏向 [chat.deepseek.com](https://chat.deepseek.com) 传入问题。

## 问题背景

`chat.deepseek.com` 原生不支持通过 URL 传入查询内容，无法像下面这样使用：

```
https://chat.deepseek.com/?q=解释黑洞
```

这意味着你无法通过链接预填对话内容，也无法从其他工具自动触发查询，更无法将 DeepSeek 设置为浏览器的自定义搜索引擎。

## 解决方案

本扩展会拦截以下格式的导航请求：

```
https://chat.deepseek.com/search?q=<你的问题>
```

然后自动完成以下步骤：

1. 重定向到 `https://chat.deepseek.com/`
2. 等待聊天输入框就绪
3. 填入你的问题
4. 自动提交——效果等同于手动输入后按下回车

## 使用方式

### 直接在地址栏输入

在地址栏输入或粘贴以下格式的 URL：

```
https://chat.deepseek.com/search?q=解释量子纠缠
```

空格可以用 `+` 或 `%20` 表示。

### 设置为 Chrome 自定义搜索引擎

1. 进入 **Chrome 设置 → 搜索引擎 → 管理搜索引擎**
2. 点击 **添加**
3. 填写以下信息：
   - **名称：** `DeepSeek`
   - **快捷字词：** `ds`（或任意你喜欢的关键词）
   - **网址：** `https://chat.deepseek.com/search?q=%s`
4. 之后在地址栏输入 `ds`，按 **Tab**，再输入问题即可直接发送

### 从其他工具或脚本调用

任何支持打开 URL 的工具（Alfred、Raycast、Shell 脚本、Markdown 链接等）都可以触发 DeepSeek 查询：

```bash
open "https://chat.deepseek.com/search?q=写一首关于大海的俳句"
```

## 安装方法

> **需要 Google Chrome 或其他基于 Chromium 的浏览器。**

1. 下载或克隆本仓库到本地文件夹。
2. 打开 Chrome，访问 `chrome://extensions/`。
3. 开启右上角的 **开发者模式**。
4. 点击 **加载已解压的扩展程序**，选择项目文件夹（`dsquery/`）。
5. 扩展即刻生效，无需重启浏览器。

## 项目结构

```
dsquery/
├── manifest.json   # 扩展元数据与权限声明（Manifest V3）
├── background.js   # Service Worker：拦截 /search?q= 并存储查询内容
├── content.js      # 内容脚本：将查询内容注入聊天输入框
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## 工作原理

```
用户访问 chat.deepseek.com/search?q=你好
        │
        ▼
background.js（Service Worker）
  • 通过 chrome.webNavigation.onBeforeNavigate 检测到 /search?q=
  • 将查询内容保存至 chrome.storage.session
  • 将当前标签页重定向到 https://chat.deepseek.com/
        │
        ▼
content.js（运行于 chat.deepseek.com）
  • 从 chrome.storage.session 读取 pendingQuery
  • 立即清除（防止刷新页面时重复提交）
  • 轮询 DOM，等待 <textarea> 出现并可见
  • 通过 React 原生 setter 注入文本，并触发 input/change 事件
  • 点击发送按钮（若找不到则回退为模拟 Enter 键按下事件）
```

### 为什么需要"React 原生 setter"技巧？

DeepSeek 前端使用 React 构建，输入框是受控组件。直接通过 `textarea.value = "..."` 赋值会绕过 React 的内部状态，导致发送按钮保持禁用状态。本扩展通过调用 `HTMLTextAreaElement.prototype.value` 的原生 setter，配合派发合成 `input` 事件，强制 React 感知到输入内容的变化。

## 所需权限说明

| 权限 | 用途 |
|---|---|
| `webNavigation` | 在页面加载前检测到 `/search?q=` 格式的导航 |
| `tabs` | 将当前标签页重定向到聊天主页 |
| `storage` | 通过 `chrome.storage.session` 在后台 Worker 与内容脚本之间传递查询内容 |
| `host_permissions: chat.deepseek.com/*` | 在该域名下运行内容脚本并拦截导航请求 |

## 注意事项

- **DOM 结构变化：** 若 DeepSeek 更新前端 UI，`content.js` 中的输入框或发送按钮选择器可能需要相应调整。
- **需要登录：** 扩展不处理登录流程，使用前请确保已登录 DeepSeek 账号。
- **单次提交：** 查询内容在读取后会立即清除，刷新页面不会重复提交。

## 许可证

MIT
