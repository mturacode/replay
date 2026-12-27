<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg"><img src="docs/banner-light.svg" alt="replay" width="100%"></picture></p>

<p align="center"><a href="README.md">English</a></p>

同一个任务，昨天成功，今天失败。`replay` 把两次运行并排放在一起，指出它们从哪一步开始走上不同的路。

```sh
npx github:mturacode/replay              # 当前目录最近的会话
npx github:mturacode/replay diff 1 2     # 两次运行在哪里分开
npx github:mturacode/replay play 1 2     # 生成可以播放、可以分享的单文件网页
```

<p align="center"><img src="docs/page.png" alt="并排的两次运行" width="860"></p>

不需要提前录制，直接读取 Claude Code 和 Codex 已有的日志。识别到的密钥和密码会被隐藏，分享前请自己再看一遍。

完整说明、测试方法和限制见 [English README](README.md)。MIT 许可。
