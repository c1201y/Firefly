import type { FriendLink, FriendsPageConfig } from "../types/friendsConfig";

// 可以在src/content/spec/friends.md中编写友链页面下方的自定义内容

// 友链页面配置
export const friendsPageConfig: FriendsPageConfig = {
	// 页面标题，如果留空则使用 i18n 中的翻译
	title: "",

	// 页面描述文本，如果留空则使用 i18n 中的翻译
	description: "",

	// 是否显示底部自定义内容（friends.mdx 中的内容）
	showCustomContent: true,

	// 是否显示评论区，需要先在commentConfig.ts启用评论系统
	showComment: true,

	// 是否开启随机排序配置，如果开启，就会忽略权重，构建时进行一次随机排序
	randomizeSort: false,
};

// 友链配置
export const friendsConfig: FriendLink[] = [
	{
		title: "涵云社区",
		imgurl: "https://www.hanyor.com/view/img/logo.png",
		desc: "",
		siteurl: "https://www.hanyor.com",
		tags: ["Blog"],
		weight: 99,
		enabled: true,
	},
	{
		title: "孟轩网的小站",
		imgurl: "https://www.mxw2024.top/favicon.ico",
		desc: "",
		siteurl: "https://www.mxw2024.top/",
		tags: ["Blog"],
		weight: 98,
		enabled: true,
	},
	{
		title: "椰汁の主页",
		imgurl: "https://free.picui.cn/free/2026/03/23/69c12fe83f7a4.jpg",
		desc: "",
		siteurl: "https://home.132614.xyz",
		tags: ["Blog"],
		weight: 97,
		enabled: true,
	},
	{
		title: "孟轩科技's blog",
		imgurl: "https://blog.mxw2024.top/_astro/mc.ilj5rztk_Z3XGAq.webp",
		desc: "",
		siteurl: "https://blog.mxw2024.top/",
		tags: ["Blog"],
		weight: 96,
		enabled: true,
	},
	{
		title: "冬月",
		imgurl: "https://z.wiki/u/QWk2h2XyU",
		desc: "",
		siteurl: "https://blog.dongyue12.cn",
		tags: ["Blog"],
		weight: 95,
		enabled: true,
	},
	{
		title: "7Star",
		imgurl: "https://img.843003.xyz/1753582892755.png",
		desc: "",
		siteurl: "https://blog.843003.xyz",
		tags: ["Blog"],
		weight: 94,
		enabled: true,
	},
	{
		title: "浪浪云",
		imgurl: "https://free.picui.cn/free/2026/04/13/69dceda619506.jpg",
		desc: "",
		siteurl: "https://langlangy.cn/",
		tags: ["Blog"],
		weight: 93,
		enabled: true,
	},
	{
		title: "语初博客",
		imgurl: "https://file.icve.com.cn/file_doc/1775486276275-szrqpk.jpg",
		desc: "",
		siteurl: "https://cloud.mxou.cn",
		tags: ["Blog"],
		weight: 92,
		enabled: true,
	},
	{
		title: "fqzlr",
		imgurl: "https://q1.qlogo.cn/g?b=qq&nk=20447289&s=640",
		desc: "",
		siteurl: "https://fqzlr.top/",
		tags: ["Blog"],
		weight: 91,
		enabled: true,
	},
	{
		title: "XIAOYU个人空间",
		imgurl: "https://cdn.magicalapk.com/square/1370419231533489.jpg",
		desc: "",
		siteurl: "https://xiaoyu.njxc.xyz/",
		tags: ["Blog"],
		weight: 90,
		enabled: true,
	},
	{
		title: "小黥霖的故事书",
		imgurl: "https://avatars.githubusercontent.com/u/267949361?v=4",
		desc: "",
		siteurl: "https://yly.ee",
		tags: ["Blog"],
		weight: 89,
		enabled: true,
	},
	{
		title: "小曹同学の博客",
		imgurl: "https://pic.caotx.cn/home/friends/avatars_0_myweb.webp",
		desc: "",
		siteurl: "https://blog.caotx.cn",
		tags: ["Blog"],
		weight: 88,
		enabled: true,
	},
	{
		title: "压力云",
		imgurl: "https://free.picui.cn/free/2026/04/05/69d25f0c75430.jpg",
		desc: "",
		siteurl: "https://cloud.mxou.cn",
		tags: ["Blog"],
		weight: 87,
		enabled: true,
	},
	{
		title: "晴宙",
		imgurl:
			"https://pilvocmbhhgywprdywkx.supabase.co/storage/v1/object/public/images/avatar/avatar.jpg",
		desc: "",
		siteurl: "https://qingzhou.dpdns.org/",
		tags: ["Blog"],
		weight: 86,
		enabled: true,
	},
	{
		title: "keiyan的小窝",
		imgurl: "https://q1.qlogo.cn/g?b=qq&nk=20447289&s=640",
		desc: "",
		siteurl: "https://keiyan.top",
		tags: ["Blog"],
		weight: 85,
		enabled: true,
	},
	{
		title: "他说",
		imgurl: "https://090909.top/assets/images/avatar.webp",
		desc: "",
		siteurl: "https://090909.top/",
		tags: ["Blog"],
		weight: 84,
		enabled: true,
	},
	{
		title: "Sakana",
		imgurl: "https://img-reg-ab.imagency.cn/e/f4faf1e3df455e46da6a9d0b8efe52e7.png",
		desc: "",
		siteurl: "http://sakana520.top",
		tags: ["Blog"],
		weight: 83,
		enabled: true,
	},
	{
		title: "MmzMing的知识库",
		imgurl: "https://i.stardots.io/784774835/StarDots-2026052116374135506.jpg",
		desc: "",
		siteurl: "https://tblog.mmzhiku.xyz",
		tags: ["Blog"],
		weight: 82,
		enabled: true,
	},
	{
		title: "夏夜流萤",
		imgurl:
			"https://weavatar.com/avatar/d252655d40d6874417a720bad0a6c5f77f8f6a1fd2f882f8f338402dc37e4190?s=640",
		desc: "飞萤之火自无梦的长夜亮起，绽放在终竟的明天。",
		siteurl: "https://blog.cuteleaf.cn",
		tags: ["Blog"],
		weight: 10,
		enabled: true,
	},
];

// 获取启用的友链并进行排序
export const getEnabledFriends = (): FriendLink[] => {
	const friends = friendsConfig.filter((friend) => friend.enabled);

	if (friendsPageConfig.randomizeSort) {
		return friends.sort(() => Math.random() - 0.5);
	}

	return friends.sort((a, b) => b.weight - a.weight);
};
