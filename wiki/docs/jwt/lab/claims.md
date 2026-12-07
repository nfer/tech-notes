---
title: claims 与校验
kind: extension
order: 5
description: claims 与校验的配套实验验证目标
---

# claims 与校验

实验依据为 [claims 与校验](/jwt/claims.html)。

## 配套实验

### 验证目标

- 控制验证时间，对照生效、过期和时钟容差的边界。
- 改变声明类型或删除必填声明，核对验证结果。
- 分别使用接收方字符串和数组，核对完整值匹配。
- 对照签发方与主体的组合身份，以及令牌年龄和标识的使用约定。
