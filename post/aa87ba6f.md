---
title: Github | 解决ssh Connection refused
date: '2024-03-22 21:16:59'
link: aa87ba6f
cover: https://typora-birdy.oss-cn-guangzhou.aliyuncs.com/2024-08-21_11-50-59.png
tags:
- Github
- SSH
categories:
- 技术
keywords:
- Github, ssh, connection refused, port 22
---

#ssh: connect to host github.com port 22: Connection refused

默认配置文件在 ~/.ssh/config
如果没有则 touch ~/.ssh/config

vim ~/.ssh/config
在其中添加这几行：
```shell
Host github.com
  Hostname ssh.github.com
  Port 443
```
