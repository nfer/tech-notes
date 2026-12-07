---
title: header 与签名算法
kind: extension
order: 4
description: header 与签名算法的配套实验验证目标
---

# header 与签名算法

实验依据为 [header 与签名算法](/jwt/header.html)。

## 配套实验

### 验证目标

- 改变算法或使用无保护令牌，核对允许范围。
- 使用同一签发方的不同用途令牌，核对类型检查。
- 改变密钥标识，确认密钥选择只发生在可信范围内。
- 构造不兼容的算法与密钥组合，核对拒绝结果。
