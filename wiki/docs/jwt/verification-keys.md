---
title: 验签公钥与密钥轮换
kind: extension
order: 6
---

# 验签公钥与密钥轮换

非对称签名使用私钥签发、公钥验证；验证方从可信来源取得公钥，JWKS 是用于表达密钥集合的 JSON 格式，更换密钥时需要处理新旧令牌的验证窗口。

## 配套实验

实验说明与验证目标位于 `lab/jwt/verification-keys/README.md`。
