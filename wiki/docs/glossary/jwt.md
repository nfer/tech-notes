---
title: JWT 字段与声明
kind: glossary
order: 3
glossary: false
---

# JWT 字段与声明

## JOSE Header {#jose-header}

JOSE Header 是描述签名或加密参数的头部。在常见的三段式 JWT 中，它包含签名算法和可选的密钥标识，验证方需要按自身信任规则处理这些参数。

## JWT 声明集合 {#jwt-claims-set}

JWT 声明集合是 JWT 所承载的一组名称与值组成的信息，例如主体、签发方和有效期。声明经过保护后仍需按接收方的使用约定检查，也不会自动跟随业务数据更新。
