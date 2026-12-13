---
title: "Convenienttext"
slug: convenienttext
published: 2026-12-13
draft: false
order: 10
description: "便捷文本工具"
image: ""
status: "published"
tags:
  - 个人项目
link:
  - label: "GitHub"
    icon: "fa7-brands:github"
    value: "https://github.com/c1201y/ConvenientText"
---

<div align="center">
<img src="https://free.picui.cn/free/2026/07/11/6a51f1b559fdc.jpg" alt="text" width="300" />
</div>

# ClassIsland 的快捷文本编辑插件移植版

> 该项目移植自 https://github.com/Tiny-Nick/ConvenientText 的适配 classisland1.7.0.1的版本

> 本项目由人类构建

## 食用方法
- 装好插件后，在设置 → 组件里把「便捷文本」拖到主界面上
- 桌面上会出现一个灰色圆 ✎ 按钮，点一下弹出编辑框
- 改文字、选颜色、调字号，点确定，主界面立刻变

## 兼容性

- ClassIsland 1.7.x
- Windows 7 / 10 / 11

## 功能

- 桌面悬浮按钮点击弹出编辑框，主界面文字实时更新
- 多组件管理：每个组件独立文字、颜色、字号，可排序
- 预设库：保存/快速切换常用文本
- 时间段自动显隐：按设定时间自动显示/隐藏
- U 盘插入提醒：插入指定 U 盘弹窗提示
- 计时关机：自定义时长、延时/提醒/强制关机
- 在校日统计：学期进度、假期自动更新
- 值日轮换：按天自动轮换值日生
- 设置锁定：密码 + TOTP 动态验证码，防止他人修改设置
- SecRandom 联动

## 作者

椰汁

- 作者主页：https://home.162614.xyz
- 网盘: https://pan.132614.xyz
- Github仓库：https://github.com/c1201y/ConvenientText

> 本插件代码由 AI （98%+）生成，如果遇到Bug欢迎去往issue反馈，目前会保持支持维护。

# 更新日志

## 1.5.0.0

- 新增：设置锁定（密码 + TOTP 动态验证码），防止他人修改设置
- 修复：倒计时关机点击「延时」后只改界面倒计时、不再真正重新计时的问题
- 修复：重复触发关机时残留空白全屏窗口的问题
- 修复：锁定期间再次唤起设置窗口会绕过锁定窗口的问题
- 修复：仅设置密码时缺少「验证」测试按钮的问题
- 修复：高 DPI 屏幕上悬浮按钮拖拽位移失真、按钮比鼠标跑得快的问题
- 修复：值日轮换页面上移/下移/删除按钮在暗色主题下不可见且 Win7 上显示为方块的问题
- 修复：解锁窗口标题栏文字显示错误的问题
- 修复：在校日统计、值日轮换跨午夜后数据不自动刷新的问题

## 1.1.0.0

- 重新进行构建并且添加md5校验值

## 1.1.0.0

- 新增悬浮窗位置记忆功能

- 优化窗口布局

## 1.0.0.0

- 项目移植基本完成

# 许可证

MIT License © 椰汁2026-2026

