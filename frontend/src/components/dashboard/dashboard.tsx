"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { Cell, Pie, PieChart } from "recharts";
import {
	Activity,
	BriefcaseBusiness,
	ArrowRight,
	ArrowUpRight,
	Boxes,
	ChartNoAxesCombined,
	Building2,
	LayoutDashboard,
	LogOut,
	Menu as MenuIcon,
	Package,
	Search,
	ShieldCheck,
	ShoppingBag,
	ClipboardList,
	Sparkles,
	Users,
	X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { FeedbackDialog } from "@/components/feedback/modal-feedback";
import { AppSelect } from "@/components/forms/app-select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AccountAvatar } from "@/components/account/account-avatar";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ManageAccountDialog } from "@/components/account/manage-account-dialog";
import {
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
	type ChartConfig,
} from "@/components/ui/chart";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	analyticsApi,
	crmApi,
	api,
	apiErrorMessage,
	authApi,
	customersApi,
	ordersApi,
	organizationsApi,
	productsApi,
	categoriesApi,
	type CurrentUser,
	type Category,
	type Member,
	type Organization,
	type Customer,
	type DashboardSummary,
	type CrmSummary,
	type Order,
	type Product,
	type SalesTrend,
	type TopProduct,
	type ProductInput,
	type CustomerInput,
	type DraftOrderInput,
	type Role,
} from "@/lib/utils";
import { hasWorkspacePermission } from "@/lib/workspace-permissions";

import { ReportsView } from "@/components/dashboard/reports-view";
import { ProductsView } from "@/components/dashboard/products-view";
import { CustomersView } from "@/components/dashboard/customers-view";
import { CrmView } from "@/components/dashboard/crm-view";
import { MyFollowUpsBell, MyWorkView } from "@/components/dashboard/my-follow-ups";
import { OrdersView } from "@/components/dashboard/orders-view";
import {
	OrganizationView,
	MembersView,
} from "@/components/dashboard/workspace-view";

type Section =
	| "Overview"
	| "Products"
	| "Customers"
	| "CRM"
	| "My Work"
	| "Orders"
	| "Reports"
	| "Organization"
	| "Members"
	| "Administration";
const dashboardSections: Section[] = [
	"Overview",
	"Products",
	"Customers",
	"CRM",
	"My Work",
	"Orders",
	"Reports",
	"Organization",
	"Members",
	"Administration",
];

function sectionFromUrl(): Section {
	const value = new URLSearchParams(window.location.search).get("section");
	return (
		dashboardSections.find(
			(item) => item.toLowerCase() === value?.toLowerCase(),
		) ?? "Overview"
	);
}
type OrderRow = Order;
type ProductRow = Product;
type CustomerRow = Customer;

type DashboardSnapshot = {
	summary?: DashboardSummary;
	trend: SalesTrend[];
	orders: OrderRow[];
	products: ProductRow[];
	customers: CustomerRow[];
	topProducts: TopProduct[];
	categories: Category[];
	organizationDetails?: Organization;
	members: Member[];
	crmSummary?: CrmSummary;
};

const dashboardCache = new Map<
	string,
	{ expiresAt: number; data: DashboardSnapshot }
>();
const dashboardCacheDuration = 30_000;

function clearDashboardCache() {
	dashboardCache.clear();
}

const previewSummary: DashboardSummary = {
	currency: "BDT",
	total_sales: "1284500.00",
	total_orders: 248,
	total_customers: 8,
	total_products: 11,
	low_stock_products: 5,
	average_order_value: "5179.44",
};
const previewTrend: SalesTrend[] = [
	{ month: "2026-05", sales: "78000", orders: 18 },
	{ month: "2026-06", sales: "103000", orders: 24 },
	{ month: "2026-07", sales: "86000", orders: 20 },
	{ month: "2026-08", sales: "141000", orders: 31 },
	{ month: "2026-09", sales: "126000", orders: 28 },
	{ month: "2026-10", sales: "183000", orders: 39 },
];
const previewTopProducts: TopProduct[] = [
	{
		product_id: "1",
		name: "Premium Notebook",
		quantity_sold: 124,
		revenue: "105400.00",
	},
	{
		product_id: "2",
		name: "Wireless Keyboard",
		quantity_sold: 58,
		revenue: "185600.00",
	},
	{
		product_id: "3",
		name: "Desk Organizer",
		quantity_sold: 47,
		revenue: "68150.00",
	},
];
const salesColors = [
	"#166f5c",
	"#39a37e",
	"#87c9ac",
	"#b7dec9",
	"#6e91b7",
	"#a18bc1",
];
const salesChartConfig = { sales: { label: "Sales" } } satisfies ChartConfig;
const previewOrders: OrderRow[] = [
	{
		id: "1",
		order_number: "BF-10248",
		status: "CONFIRMED",
		total_amount: "24500.00",
		created_at: "2026-10-29",
		customer_id: null,
		items: [],
		subtotal: "24500.00",
		discount_amount: "0.00",
		tax_amount: "0.00",
		notes: "",
		confirmed_at: "2026-10-29",
	},
	{
		id: "2",
		order_number: "BF-10247",
		status: "DRAFT",
		total_amount: "10800.00",
		created_at: "2026-10-28",
		customer_id: null,
		items: [],
		subtotal: "10800.00",
		discount_amount: "0.00",
		tax_amount: "0.00",
		notes: "",
		confirmed_at: null,
	},
	{
		id: "3",
		order_number: "BF-10246",
		status: "CONFIRMED",
		total_amount: "36750.00",
		created_at: "2026-10-27",
		customer_id: null,
		items: [],
		subtotal: "36750.00",
		discount_amount: "0.00",
		tax_amount: "0.00",
		notes: "",
		confirmed_at: "2026-10-27",
	},
	{
		id: "4",
		order_number: "BF-10245",
		status: "CANCELLED",
		total_amount: "8200.00",
		created_at: "2026-10-26",
		customer_id: null,
		items: [],
		subtotal: "8200.00",
		discount_amount: "0.00",
		tax_amount: "0.00",
		notes: "",
		confirmed_at: null,
	},
];
const previewCategories: Category[] = [
	{ id: "stationery", name: "Stationery", description: "Office essentials", is_active: true },
	{ id: "electronics", name: "Electronics", description: "Desk technology", is_active: true },
	{ id: "desk", name: "Desk accessories", description: "Workspace accessories", is_active: true },
	{ id: "drinkware", name: "Drinkware", description: "Cups and bottles", is_active: true },
];
const previewProductRows = [
	["Premium Notebook", "PN-001", "stationery", 850, 500, 42, 10, true],
	["Desk Organizer", "DO-204", "desk", 1450, 900, 7, 12, true],
	["Wireless Keyboard", "WK-083", "electronics", 3200, 2200, 18, 8, true],
	["Ceramic Mug", "CM-109", "drinkware", 680, 400, 5, 10, true],
	["Gel Pen Set", "GP-315", "stationery", 450, 250, 64, 15, true],
	["USB-C Hub", "UH-420", "electronics", 2850, 1900, 0, 6, true],
	["Desk Lamp", "DL-118", "desk", 2400, 1600, 23, 8, true],
	["Insulated Bottle", "IB-522", "drinkware", 1250, 780, 9, 12, true],
	["Sticky Notes Pack", "SN-406", "stationery", 320, 170, 38, 10, true],
	["Wireless Mouse", "WM-087", "electronics", 1850, 1200, 0, 5, true],
	["Monitor Stand", "MS-235", "desk", 2750, 1750, 16, 7, true],
	["Classic Planner", "CP-202", null, 1100, 650, 14, 6, false],
] as const;
const previewProducts: ProductRow[] = previewProductRows.map(([
	name, sku, category, sellingPrice, costPrice, stockQuantity, reorderLevel, isActive,
], index) => ({
	id: String(index + 1), name, sku, category,
	selling_price: sellingPrice.toFixed(2), cost_price: costPrice.toFixed(2),
	stock_quantity: stockQuantity, reorder_level: reorderLevel, is_active: isActive,
	description: "", created_at: "2026-10-01",
}));
const previewCustomers: CustomerRow[] = [
	{
		id: "1",
		name: "Ayesha Rahman",
		email: "ayesha@example.com",
		phone: "+880 1711 223344",
		created_at: "2026-10-20",
		address: "",
		notes: "",
		is_active: true,
	},
	{
		id: "2",
		name: "Tanvir Hasan",
		email: "tanvir@example.com",
		phone: "+880 1812 345678",
		created_at: "2026-10-17",
		address: "",
		notes: "",
		is_active: true,
	},
	{
		id: "3",
		name: "Nusrat Jahan",
		email: "nusrat@example.com",
		phone: "+880 1913 456789",
		created_at: "2026-10-14",
		address: "",
		notes: "",
		is_active: true,
	},
	...[
		["4", "Farhan Ahmed", "farhan@example.com", "+880 1714 567890"],
		["5", "Maliha Chowdhury", "maliha@example.com", "+880 1815 678901"],
		["6", "Rafiul Islam", "rafiul@example.com", "+880 1916 789012"],
		["7", "Sadia Karim", "sadia@example.com", "+880 1717 890123"],
		["8", "Nabil Hossain", "nabil@example.com", "+880 1818 901234"],
	].map(([id, name, email, phone]) => ({
		id, name, email, phone, created_at: "2026-10-10",
		address: "", notes: "", is_active: true,
	})),
];
const previewMembers: Member[] = [
	["1", "Ayesha", "Rahman", "OWNER"],
	["2", "Tanvir", "Hasan", "MANAGER"],
	["3", "Nusrat", "Jahan", "STAFF"],
	["4", "Farhan", "Ahmed", "STAFF"],
].map(([id, first_name, last_name, role]) => ({
	id, user: id, first_name, last_name,
	email: `${first_name.toLowerCase()}.${last_name.toLowerCase()}@example.com`,
	avatar_url: null, role: role as Member["role"],
	joined_at: "2026-10-01", permissions_override: null, effective_permissions: [],
}));
const previewOrganization: Organization = {
	id: "preview", name: "BizFlow Demo", slug: "bizflow-demo",
	email: "hello@example.com", phone: "+880 1700 000000",
	address: "Dhaka, Bangladesh", currency: "BDT",
	created_at: "2026-10-01",
};
const previewPermissions: Record<Role, string[]> = {
	OWNER: ["organizations.view", "organizations.update", "members.view", "inventory.view", "inventory.manage", "customers.view", "customers.manage", "crm.view", "crm.manage", "sales.confirm", "sales.view", "sales.manage", "sales.cancel", "sales.invoice", "analytics.view"],
	MANAGER: ["organizations.view", "organizations.update", "members.view", "inventory.view", "inventory.manage", "customers.view", "customers.manage", "crm.view", "crm.manage", "sales.confirm", "sales.view", "sales.manage", "sales.cancel", "sales.invoice", "analytics.view"],
	STAFF: ["organizations.view", "members.view", "inventory.view", "customers.view", "customers.manage", "crm.view", "crm.manage", "sales.confirm", "sales.view", "sales.invoice", "analytics.view"],
};
const previewStorageKey = "bizflow-preview-v1";
function loadPreviewState() {
	const defaults = { role: "OWNER" as Role, products: previewProducts, customers: previewCustomers, orders: previewOrders };
	if (typeof window === "undefined") return defaults;
	try {
		const saved = window.sessionStorage.getItem(previewStorageKey);
		if (!saved) return defaults;
		const data = JSON.parse(saved) as Partial<typeof defaults>;
		return {
			role: data.role && previewPermissions[data.role] ? data.role : defaults.role,
			products: Array.isArray(data.products) ? data.products : defaults.products,
			customers: Array.isArray(data.customers) ? data.customers : defaults.customers,
			orders: Array.isArray(data.orders) ? data.orders : defaults.orders,
		};
	} catch {
		return defaults;
	}
}

const nav: { label: Section; icon: typeof LayoutDashboard }[] = [
	{ label: "Overview", icon: LayoutDashboard },
	{ label: "Products", icon: Package },
	{ label: "Customers", icon: Users },
	{ label: "CRM", icon: Activity },
	{ label: "My Work", icon: BriefcaseBusiness },
	{ label: "Orders", icon: ShoppingBag },
	{ label: "Organization", icon: Building2 },
	{ label: "Members", icon: ClipboardList },
];
const sectionPermission: Record<Section, string> = {
	Overview: "analytics.view",
	Products: "inventory.view",
	Customers: "customers.view",
	CRM: "crm.view",
	"My Work": "",
	Orders: "sales.view",
	Reports: "analytics.view",
	Organization: "organizations.view",
	Members: "members.view",
	Administration: "organizations.update",
};

function money(value: string, currency: string) {
	return new Intl.NumberFormat("en-BD", {
		style: "currency",
		currency,
		maximumFractionDigits: 0,
	}).format(Number(value));
}
function date(value: string) {
	return new Intl.DateTimeFormat("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
	}).format(new Date(value));
}
function statusVariant(
	status: string,
): "default" | "secondary" | "destructive" {
	return status === "CONFIRMED"
		? "default"
		: status === "CANCELLED"
			? "destructive"
			: "secondary";
}

export function Dashboard() {
	const router = useRouter();
	const [section, setSection] = useState<Section>("Overview");
	const [workFocusId, setWorkFocusId] = useState<string>();
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [accountOpen, setAccountOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [user, setUser] = useState<CurrentUser | null>(null);
	const [organizationId, setOrganizationId] = useState("");
	const [checking, setChecking] = useState(true);
	const [loading, setLoading] = useState(false);
	const [summary, setSummary] = useState<DashboardSummary>();
	const [trend, setTrend] = useState<SalesTrend[]>([]);
	const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
	const [orders, setOrders] = useState<OrderRow[]>([]);
	const [products, setProducts] = useState<ProductRow[]>([]);
	const [categories, setCategories] = useState<Category[]>([]);
	const [customers, setCustomers] = useState<CustomerRow[]>([]);
	const [organizationDetails, setOrganizationDetails] =
		useState<Organization>();
	const [members, setMembers] = useState<Member[]>([]);
	const [initialPreview] = useState(loadPreviewState);
	const [previewRole, setPreviewRole] = useState<Role>(initialPreview.role);
	const [demoProducts, setDemoProducts] = useState<ProductRow[]>(initialPreview.products);
	const [demoCustomers, setDemoCustomers] = useState<CustomerRow[]>(initialPreview.customers);
	const [demoOrders, setDemoOrders] = useState<OrderRow[]>(initialPreview.orders);
	const [crmSummary, setCrmSummary] = useState<CrmSummary>();
	const [dataErrors, setDataErrors] = useState<string[]>([]);
	const [sessionError, setSessionError] = useState<string>();
	const [retryKey, setRetryKey] = useState(0);
	const [dataRefreshKey, setDataRefreshKey] = useState(0);
	const [organizationName, setOrganizationName] = useState("");
	const [organizationError, setOrganizationError] = useState<string>();
	const [creatingOrganization, setCreatingOrganization] = useState(false);

	useEffect(() => {
		const syncSection = () => {
			const next = sectionFromUrl();
			setLoading(true);
			setSection(next);
			setSearch("");
		};
		syncSection();
		window.addEventListener("popstate", syncSection);
		return () => window.removeEventListener("popstate", syncSection);
	}, []);

	useEffect(() => {
		if (!user) window.sessionStorage.setItem(previewStorageKey, JSON.stringify({ role: previewRole, products: demoProducts, customers: demoCustomers, orders: demoOrders }));
	}, [user, previewRole, demoProducts, demoCustomers, demoOrders]);

	useEffect(() => {
		void authApi
			.me()
			.then((me) => {
				setSessionError(undefined);
				setUser(me);
				setLoading(me.organizations.length > 0);
				setOrganizationId((current) =>
					me.organizations.some((item) => item.id === current)
						? current
						: (me.organizations[0]?.id ?? ""),
				);
			})
			.catch((error: unknown) => {
				clearDashboardCache();
				setUser(null);
				setLoading(false);
				setOrganizationId("");
				setDataErrors([]);
				if (!axios.isAxiosError(error) || error.response?.status !== 401) {
					setSessionError(apiErrorMessage(error));
				}
			})
			.finally(() => setChecking(false));
	}, [retryKey]);

	useEffect(() => {
		if (!organizationId || !user) return;
		const allowed = new Set(
			user.organizations.find((item) => item.id === organizationId)
				?.permissions ?? [],
		);
		const can = (permission: string) =>
			hasWorkspacePermission(allowed, permission);
		const needsSummary = ["Overview", "Products", "CRM", "Orders"].includes(section);
		const needsTrend = ["Overview", "Reports"].includes(section);
		const needsOrders = ["Overview", "Customers", "CRM", "Orders"].includes(section);
		const needsProducts = ["Overview", "Orders"].includes(section);
		const needsCustomers = ["Customers", "CRM", "Orders"].includes(section);
		const needsMembers = ["CRM", "Members"].includes(section);
		const cacheKey = JSON.stringify([
			user.id,
			organizationId,
			section,
			[...allowed].sort(),
		]);
		let active = true;
		const load = async () => {
			const cached = dashboardCache.get(cacheKey);
			if (cached && cached.expiresAt > Date.now()) {
				await Promise.resolve();
				if (!active) return;
				setSummary(cached.data.summary);
				setTrend(cached.data.trend);
				setOrders(cached.data.orders);
				setProducts(cached.data.products);
				setCustomers(cached.data.customers);
				setTopProducts(cached.data.topProducts);
				setCategories(cached.data.categories);
				setOrganizationDetails(cached.data.organizationDetails);
				setMembers(cached.data.members);
				setCrmSummary(cached.data.crmSummary);
				setDataErrors([]);
				setLoading(false);
				return;
			}
			dashboardCache.delete(cacheKey);
			const results = await Promise.allSettled([
				needsSummary && can("analytics.view")
					? analyticsApi.summary(organizationId)
					: Promise.resolve(undefined),
				needsTrend && can("analytics.view")
					? analyticsApi.salesTrend(organizationId)
					: Promise.resolve([]),
				needsOrders && can("sales.view")
					? ordersApi.list(organizationId)
					: Promise.resolve([]),
				needsProducts && can("inventory.view")
					? productsApi
							.page(organizationId, 1, "", { lowStock: true })
							.then((page) => page.results)
					: Promise.resolve([]),
				needsCustomers && can("customers.view")
					? customersApi.list(organizationId)
					: Promise.resolve([]),
				section === "Reports" && can("analytics.view")
					? analyticsApi.topProducts(organizationId, 10)
					: Promise.resolve([]),
				section === "Products" && can("inventory.view")
					? categoriesApi.list(organizationId)
					: Promise.resolve([]),
				section === "Organization" && can("organizations.view")
					? organizationsApi.get(organizationId)
					: Promise.resolve(undefined),
				needsMembers && can("members.view")
					? organizationsApi.members(organizationId)
					: Promise.resolve([]),
				["Overview", "Reports"].includes(section) && can("crm.view")
					? crmApi.summary(organizationId)
					: Promise.resolve(undefined),
			] as const);
			if (!active) return;
			const data: DashboardSnapshot = {
				summary:
					results[0].status === "fulfilled" ? results[0].value : undefined,
				trend: results[1].status === "fulfilled" ? results[1].value : [],
				orders: results[2].status === "fulfilled" ? results[2].value : [],
				products: results[3].status === "fulfilled" ? results[3].value : [],
				customers: results[4].status === "fulfilled" ? results[4].value : [],
				topProducts: results[5].status === "fulfilled" ? results[5].value : [],
				categories: results[6].status === "fulfilled" ? results[6].value : [],
				organizationDetails:
					results[7].status === "fulfilled" ? results[7].value : undefined,
				members: results[8].status === "fulfilled" ? results[8].value : [],
				crmSummary: results[9].status === "fulfilled" ? results[9].value : undefined,
			};
			setSummary(data.summary);
			setTrend(data.trend);
			setOrders(data.orders);
			setProducts(data.products);
			setCustomers(data.customers);
			setTopProducts(data.topProducts);
			setCategories(data.categories);
			setOrganizationDetails(data.organizationDetails);
			setMembers(data.members);
			setCrmSummary(data.crmSummary);
			if (results.every((result) => result.status === "fulfilled")) {
				dashboardCache.set(cacheKey, {
					expiresAt: Date.now() + dashboardCacheDuration,
					data,
				});
			}
			const labels = [
				"Summary",
				"Sales trend",
				"Orders",
				"Products",
				"Customers",
				"Top products",
				"Categories",
				"Organization",
				"Members",
				"CRM summary",
			];
			setDataErrors(
				results.flatMap((result, index) =>
					result.status === "rejected"
						? [`${labels[index]}: ${apiErrorMessage(result.reason)}`]
						: [],
				),
			);
			setLoading(false);
		};
		void load();
		return () => {
			active = false;
		};
	}, [organizationId, retryKey, dataRefreshKey, user, section]);

	const preview = !user;
	const currentSummary = preview ? {
		...previewSummary,
		total_customers: demoCustomers.filter((item) => item.is_active).length,
		total_products: demoProducts.filter((item) => item.is_active).length,
		low_stock_products: demoProducts.filter((item) => item.is_active && item.stock_quantity <= item.reorder_level).length,
	} : summary;
	const currentTrend = preview ? previewTrend : trend;
	const currentOrders = preview ? demoOrders : orders;
	const currentProducts = preview ? demoProducts : products;
	const currentCategories = preview ? previewCategories : categories;
	const currentCustomers = preview ? demoCustomers : customers;
	const currentMembers = preview ? previewMembers : members;
	const currentTopProducts = preview ? previewTopProducts : topProducts;
	const currency = currentSummary?.currency ?? "BDT";
	const organization = user?.organizations.find(
		(item) => item.id === organizationId,
	);
	const permissions = new Set(preview ? previewPermissions[previewRole] : (organization?.permissions ?? []));
	const canView = (next: Section) =>
		next === "My Work" ? !!organizationId
			: next === "Administration" ? preview && previewRole === "OWNER"
			: hasWorkspacePermission(permissions, sectionPermission[next]);
	const visibleNav = nav.filter(({ label }) =>
		canView(label) && !(label === "My Work" && organization?.role === "OWNER"),
	);
	const activeSection = canView(section)
		? section
		: (visibleNav[0]?.label ?? (canView("Reports") ? "Reports" : null));
	const filteredProducts = currentProducts.filter((item) =>
		`${item.name} ${item.sku}`.toLowerCase().includes(search.toLowerCase()),
	);
	const filteredCustomers = currentCustomers.filter((item) =>
		`${item.name} ${item.email}`.toLowerCase().includes(search.toLowerCase()),
	);
	const filteredMembers = currentMembers.filter((item) =>
		`${item.first_name} ${item.last_name} ${item.email}`
			.toLowerCase().includes(search.toLowerCase()),
	);
	const filteredOrders = currentOrders.filter((item) =>
		`${item.order_number} ${item.status}`
			.toLowerCase()
			.includes(search.toLowerCase()),
	);
	function savePreviewProduct(input: ProductInput, id?: string) {
		setDemoProducts((current) => id
			? current.map((item) => item.id === id ? { ...item, ...input } : item)
			: [...current, { id: crypto.randomUUID(), name: input.name, sku: input.sku, category: input.category ?? null, description: input.description ?? "", cost_price: input.cost_price, selling_price: input.selling_price, stock_quantity: 0, reorder_level: input.reorder_level ?? 0, is_active: true, created_at: new Date().toISOString() }]);
	}
	function removePreviewProduct(id: string) {
		setDemoProducts((current) => current.map((item) => item.id === id ? { ...item, is_active: false } : item));
	}
	function savePreviewCustomer(input: CustomerInput, id?: string) {
		setDemoCustomers((current) => id
			? current.map((item) => item.id === id ? { ...item, ...input } : item)
			: [...current, { id: crypto.randomUUID(), name: input.name, email: input.email ?? "", phone: input.phone ?? "", address: input.address ?? "", notes: input.notes ?? "", is_active: true, created_at: new Date().toISOString() }]);
	}
	function removePreviewCustomer(id: string) {
		setDemoCustomers((current) => current.map((item) => item.id === id ? { ...item, is_active: false } : item));
	}
	function savePreviewOrder(input: DraftOrderInput, id?: string) {
		const items = (input.items ?? []).map((line) => {
			const product = demoProducts.find((item) => item.id === line.product_id);
			const unitPrice = Number(product?.selling_price ?? 0);
			return { product_id: line.product_id, product_name: product?.name ?? "Product", quantity: line.quantity, unit_price: unitPrice.toFixed(2), line_total: (unitPrice * line.quantity).toFixed(2) };
		});
		const subtotal = items.reduce((sum, item) => sum + Number(item.line_total), 0);
		const discount = Number(input.discount_amount ?? 0);
		const tax = Number(input.tax_amount ?? 0);
		setDemoOrders((current) => {
			const existing = current.find((item) => item.id === id);
			const order: OrderRow = { id: id ?? crypto.randomUUID(), order_number: existing?.order_number ?? `BF-DEMO-${current.length + 1}`, status: "DRAFT", customer_id: input.customer_id ?? null, items, subtotal: subtotal.toFixed(2), discount_amount: discount.toFixed(2), tax_amount: tax.toFixed(2), total_amount: (subtotal - discount + tax).toFixed(2), notes: input.notes ?? "", created_at: existing?.created_at ?? new Date().toISOString(), confirmed_at: null };
			return id ? current.map((item) => item.id === id ? order : item) : [order, ...current];
		});
	}
	function changePreviewOrderStatus(id: string, status: "CONFIRMED" | "CANCELLED") {
		const order = demoOrders.find((item) => item.id === id);
		if (status === "CONFIRMED" && order?.status === "DRAFT") {
			setDemoProducts((current) => current.map((product) => {
				const sold = order.items.find((item) => item.product_id === product.id)?.quantity ?? 0;
				return sold ? { ...product, stock_quantity: Math.max(0, product.stock_quantity - sold) } : product;
			}));
		}
		setDemoOrders((current) => current.map((item) => item.id === id ? { ...item, status, confirmed_at: status === "CONFIRMED" ? new Date().toISOString() : item.confirmed_at } : item));
	}

	async function logout() {
		try {
			await authApi.logout();
		} finally {
			clearDashboardCache();
			router.push("/login");
			router.refresh();
		}
	}
	async function createOrganization(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setCreatingOrganization(true);
		setOrganizationError(undefined);
		try {
			const slug = organizationName
				.trim()
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, "-")
				.replace(/^-|-$/g, "");
			if (!slug) throw new Error("Enter an organization name.");
			const created = await organizationsApi.create({
				name: organizationName.trim(),
				slug,
			});
			clearDashboardCache();
			const me = await authApi.me(created.id);
			setUser(me);
			setLoading(true);
			setOrganizationId(created.id);
		} catch (cause) {
			setOrganizationError(apiErrorMessage(cause));
		} finally {
			setCreatingOrganization(false);
		}
	}
	function selectSection(next: Section) {
		if (!canView(next)) return;
		if (next !== section && user && organizationId) setLoading(true);
		setSection(next);
		setSearch("");
		const url = new URL(window.location.href);
		if (next === "Overview") url.searchParams.delete("section");
		else url.searchParams.set("section", next.toLowerCase());
		window.history.pushState(null, "", url);
	}

	if (checking) {
		return (
			<main
				className="flex min-h-screen items-center justify-center bg-[#f7f9f8] p-6 dark:bg-background"
				role="status"
				aria-label="Loading workspace">
				<div className="flex h-32 w-40 items-center justify-center" aria-hidden="true">
					<div className="bizflow-loader-boxes">
						{Array.from({ length: 4 }, (_, index) => (
							<div className="box" key={index}>
								<div /><div /><div /><div />
							</div>
						))}
					</div>
				</div>
			</main>
		);
	}

	return (
		<div className="min-h-screen bg-[#f7f9f8] text-foreground dark:bg-background">
			{user && (
				<ManageAccountDialog
					user={user}
					open={accountOpen}
					onOpenChange={setAccountOpen}
					onUpdated={(updated) => {
						clearDashboardCache();
						setMembers((current) =>
							current.map((member) =>
								member.user === updated.id ? { ...member, ...updated } : member,
							),
						);
						setUser((current) =>
							current ? { ...current, ...updated } : current,
						);
					}}
				/>
			)}
			<FeedbackDialog
				open={!!organizationError}
				title="Organization could not be created"
				message={organizationError}
				onClose={() => setOrganizationError(undefined)}
			/>
			<FeedbackDialog
				open={!!sessionError}
				title="Backend request failed"
				message={`The request to ${api.defaults.baseURL} failed: ${sessionError ?? ""}`}
				onClose={() => setSessionError(undefined)}
				action={{
					label: "Retry",
					onClick: () => {
						clearDashboardCache();
						setSessionError(undefined);
						setChecking(true);
						setRetryKey((value) => value + 1);
					},
				}}
			/>
			<FeedbackDialog
				open={dataErrors.length > 0}
				title="Live data could not be loaded"
				details={dataErrors}
				onClose={() => setDataErrors([])}
				action={{
					label: "Retry",
					onClick: () => {
						clearDashboardCache();
						setDataErrors([]);
						setLoading(true);
						setRetryKey((value) => value + 1);
					},
				}}
			/>
			<aside className="fixed inset-y-0 left-0 z-20 hidden h-screen w-64 flex-col overflow-hidden border-r border-border bg-card px-4 py-6 lg:flex [@supports(height:100dvh)]:h-dvh">
				<div className="px-3">
					<BrandLogo className="h-16 w-32" />
				</div>
				<div className="sidebar-scroll mt-8 min-h-0 flex-1 overflow-y-auto pr-1">
					<div className="mt-2 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
						Workspace
					</div>
					<nav aria-label="Main navigation" className="mt-3 space-y-1">
						{visibleNav.map(({ label, icon: Icon }) => (
							<button
								key={label}
								type="button"
								onClick={() => selectSection(label)}
								className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${activeSection === label ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
								<Icon className="size-[18px]" />
								{label}
								{activeSection === label && (
									<span className="ml-auto size-1.5 rounded-full bg-primary" />
								)}
							</button>
						))}
					</nav>
					{canView("Reports") && (
						<div className="mt-9 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
							Insights
						</div>
					)}
					{canView("Reports") && (
						<button
							type="button"
							onClick={() => selectSection("Reports")}
							className={`mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${activeSection === "Reports" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
							<ChartNoAxesCombined className="size-[18px]" />
							Reports
							{activeSection === "Reports" && (
								<span className="ml-auto size-1.5 rounded-full bg-primary" />
							)}
						</button>
					)}
					{preview && previewRole === "OWNER" ? (
						<button type="button" onClick={() => selectSection("Administration")} className={`mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${activeSection === "Administration" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><ShieldCheck className="size-[18px]" />Administrator</button>
					) : organization?.role === "OWNER" && (
						<Link
							href={`/admin?organization=${organizationId}`}
							className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
							<ShieldCheck className="size-[18px]" />
							Administrator
						</Link>
					)}
					<div className="mt-8 mb-4">
						<div className="rounded-2xl bg-[#e7f5ed] p-4 text-[#184a39] dark:bg-primary/10 dark:text-foreground">
							<Sparkles className="size-5" />
							<p className="mt-3 text-sm font-semibold">
								Your business, in focus.
							</p>
							<p className="mt-1 text-xs leading-5 opacity-75">
								Track what matters from one workspace.
							</p>
						</div>
					</div>
				</div>
				<div className="flex shrink-0 items-center gap-3 border-t border-border px-2 pt-4">
					{user ? (
						<AccountAvatar user={user} />
					) : (
						<span className="flex size-9 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
							BF
						</span>
					)}
					<div className="min-w-0 flex-1">
						<p className="truncate text-sm font-semibold">
							{user
								? `${user.first_name} ${user.last_name}`.trim() || user.email
								: "Preview workspace"}
						</p>
						<p className="truncate text-xs text-muted-foreground">
							{organization?.name ?? "Explore BizFlow"}
						</p>
					</div>
					{user && (
						<button
							type="button"
							onClick={() => void logout()}
							aria-label="Log out"
							className="text-muted-foreground hover:text-foreground">
							<LogOut className="size-4" />
						</button>
					)}
				</div>
			</aside>
			<Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
				<DialogContent
					showCloseButton={false}
					className="flex flex-col gap-0 overflow-y-auto rounded-none border-r border-border p-4 py-6 lg:hidden"
					style={{
						top: 0,
						left: 0,
						transform: "none",
						width: "18rem",
						maxWidth: "85vw",
						height: "100dvh",
						maxHeight: "100dvh",
					}}>
					<div className="flex items-center justify-between px-2">
						<DialogTitle>
							<BrandLogo className="h-16 w-32" />
						</DialogTitle>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label="Close menu"
							onClick={() => setDrawerOpen(false)}>
							<X className="size-5" />
						</Button>
					</div>
					<p className="mt-9 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
						Workspace
					</p>
					<nav aria-label="Drawer navigation" className="mt-3 space-y-1">
						{visibleNav.map(({ label, icon: Icon }) => (
							<button
								key={label}
								type="button"
								onClick={() => {
									selectSection(label);
									setDrawerOpen(false);
								}}
								className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${activeSection === label ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
								<Icon className="size-[18px]" />
								{label}
								{activeSection === label && (
									<span className="ml-auto size-1.5 rounded-full bg-primary" />
								)}
							</button>
						))}
					</nav>
					{canView("Reports") && (
						<>
							<p className="mt-9 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
								Insights
							</p>
							<button
								type="button"
								onClick={() => {
									selectSection("Reports");
									setDrawerOpen(false);
								}}
								className={`mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${activeSection === "Reports" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
								<ChartNoAxesCombined className="size-[18px]" />
								Reports
							</button>
						</>
					)}
					{preview && previewRole === "OWNER" ? (
						<button type="button" onClick={() => { selectSection("Administration"); setDrawerOpen(false); }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${activeSection === "Administration" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><ShieldCheck className="size-[18px]" />Administrator</button>
					) : organization?.role === "OWNER" && (
						<Link
							href={`/admin?organization=${organizationId}`}
							onClick={() => setDrawerOpen(false)}
							className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
							<ShieldCheck className="size-[18px]" />
							Administrator
						</Link>
					)}
					<div className="mt-auto border-t border-border px-2 pt-4">
						{user && <AccountAvatar user={user} size={40} />}
						<p className="mt-3 truncate text-sm font-semibold">
							{user
								? `${user.first_name} ${user.last_name}`.trim() || user.email
								: "Preview workspace"}
						</p>
						<p className="truncate text-xs text-muted-foreground">
							{organization?.name ?? "Explore BizFlow"}
						</p>
						{user && (
							<div className="mt-3 flex flex-wrap gap-2">
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={() => {
										setDrawerOpen(false);
										setAccountOpen(true);
									}}>
									Manage account
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => {
										setDrawerOpen(false);
										void logout();
									}}>
									<LogOut className="size-4" />
									Log out
								</Button>
							</div>
						)}
					</div>
				</DialogContent>
			</Dialog>

			<div className="lg:pl-64">
				<header className="sticky top-0 z-10 flex h-18 items-center justify-between gap-4 border-b border-border bg-card/95 px-5 backdrop-blur sm:px-8">
					<div className="flex min-w-0 items-center gap-3">
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							className="lg:hidden"
							aria-label="Open menu"
							aria-expanded={drawerOpen}
							onClick={() => setDrawerOpen(true)}>
							<MenuIcon className="size-5" />
						</Button>
						<p className="truncate text-sm font-semibold">
							Hello{user ? `, ${user.first_name.trim() || user.email.split("@")[0]}` : ""}!
						</p>
					</div>
					<div className="flex items-center gap-3">
						{user && user.organizations.length > 1 && (
							<label className="sr-only" htmlFor="organization-switcher">
								Organization
							</label>
						)}
						{user && user.organizations.length > 1 && (
							<AppSelect
								id="organization-switcher"
								ariaLabel="Organization"
								value={organizationId}
								onValueChange={(next) => {
									setLoading(true);
									setOrganizationId(next);
								}}
								options={user.organizations.map((item) => ({
									value: item.id,
									label: item.name,
								}))}
								placeholder="Select organization"
								className="w-36 sm:w-48"
							/>
						)}
						<ThemeToggle />
						{user && organizationId && <MyFollowUpsBell key={organizationId} organizationId={organizationId} onOpen={(targetId) => { setWorkFocusId(targetId); selectSection("My Work"); }} />}
						{user ? (
							<Menu.Root>
								<Menu.Trigger
									aria-label="Account menu"
									className="rounded-full p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
									<AccountAvatar user={user} size={36} />
								</Menu.Trigger>
								<Menu.Portal>
									<Menu.Positioner align="end" sideOffset={8} className="z-50">
										<Menu.Popup className="z-50 min-w-52 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none">
											<div className="border-b border-border px-3 py-2">
												<p className="truncate text-sm font-semibold">
													{`${user.first_name} ${user.last_name}`.trim() ||
														user.email}
												</p>
												<p className="truncate text-xs text-muted-foreground">
													{user.email}
												</p>
											</div>
											<Menu.Item
												onClick={() => setAccountOpen(true)}
												className="mt-1 cursor-pointer rounded-lg px-3 py-2 text-sm outline-none data-highlighted:bg-muted">
												Manage account
											</Menu.Item>
											<Menu.Item
												onClick={() => void logout()}
												className="cursor-pointer rounded-lg px-3 py-2 text-sm text-destructive outline-none data-highlighted:bg-muted">
												Log out
											</Menu.Item>
										</Menu.Popup>
									</Menu.Positioner>
								</Menu.Portal>
							</Menu.Root>
						) : (
							<Button
								render={<Link href="/login" />}
								nativeButton={false}
								size="sm">
								Log in <ArrowRight className="size-4" />
							</Button>
						)}
					</div>
				</header>
				<main className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
					{preview && !checking && (
						<div className="mb-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-5 py-3 text-sm">
							<div className="flex items-center gap-2">
								<Sparkles className="size-4 text-primary" />
								<span>
									<strong>Preview mode.</strong> Explore BizFlow with sample data.
								</span>
							</div>
							<div className="flex flex-wrap items-center gap-3">
								<label className="flex items-center gap-2 text-sm font-medium">Preview as
									<select aria-label="Preview as role" value={previewRole} onChange={(event) => setPreviewRole(event.target.value as Role)} className="h-9 rounded-lg border border-input bg-background px-3 text-foreground">
										<option value="OWNER">Admin</option><option value="MANAGER">Manager</option><option value="STAFF">Staff</option>
									</select>
								</label>
							<Link
								href="/login"
								className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
								Connect your workspace <ArrowRight className="size-4" />
							</Link>
							</div>
						</div>
					)}
					{user && !organizationId && (
						<Card className="mb-7 max-w-xl">
							<CardHeader>
								<CardTitle>No organization is linked to this account</CardTitle>
								<CardDescription>
									Business data belongs to an organization. Ask its owner to add
									your email as a member to see existing records, or create a
									new workspace below.
								</CardDescription>
							</CardHeader>
							<CardContent>
								<form
									onSubmit={(event) => void createOrganization(event)}
									className="flex flex-wrap gap-3">
									<Input
										aria-label="Organization name"
										value={organizationName}
										onChange={(event) =>
											setOrganizationName(event.target.value)
										}
										placeholder="New organization name"
										required
										className="min-w-48 flex-1"
									/>
									<Button type="submit" disabled={creatingOrganization}>
										{creatingOrganization
											? "Creating..."
											: "Create new organization"}
									</Button>
								</form>
							</CardContent>
						</Card>
					)}
					<div className="mb-8 flex flex-wrap items-end justify-between gap-4">
						<div>
							<h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
								{activeSection === "Overview"
									? "Good to see you"
									: (activeSection ?? "Workspace")}
								<span className="text-primary">
									{activeSection === "Overview" ? "." : ""}
								</span>
							</h1>
							{(activeSection === "Overview" || activeSection === "Reports" || !activeSection) && (
								<p className="mt-2 text-sm text-muted-foreground">
									{activeSection === "Overview"
										? "Here is what is happening across your business today."
										: activeSection === "Reports"
											? "Sales performance and product insights for your workspace."
											: "No sections are available for your role."}
								</p>
							)}
						</div>
						{activeSection &&
							activeSection !== "Overview" &&
							activeSection !== "Reports" &&
							activeSection !== "CRM" &&
							activeSection !== "My Work" && (
								<div className="relative w-full sm:w-64">
									<Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
									<Input
										aria-label={`Search ${activeSection}`}
										value={search}
										onChange={(event) => setSearch(event.target.value)}
										placeholder={`Search ${activeSection.toLowerCase()}...`}
										className="pl-9"
									/>
								</div>
							)}
					</div>

					{loading && user && organizationId && activeSection ? (
						<SectionSkeleton section={activeSection} />
					) : user && !organizationId ? null : !activeSection ? (
						<p className="text-sm text-muted-foreground">
							Ask your organization owner for access to a workspace section.
						</p>
					) : activeSection === "Overview" ? (
						<Overview
							summary={currentSummary}
							crmSummary={crmSummary}
							trend={currentTrend}
							orders={currentOrders}
							products={currentProducts}
							currency={currency}
							onNavigate={selectSection}
							canView={canView}
						/>
					) : activeSection === "Products" ? (
						<ProductsView
							products={filteredProducts}
							categories={currentCategories}
							currency={currency}
							organizationId={organizationId}
							canManage={permissions.has("inventory.manage")}
							canViewPurchasing={permissions.has("inventory.view") || permissions.has("inventory.manage")}
							previewActions={preview ? { saveProduct: savePreviewProduct, removeProduct: removePreviewProduct } : undefined}
							search={search}
							onSaved={() => {
								clearDashboardCache();
								setDataRefreshKey((value) => value + 1);
							}}
						/>
					) : activeSection === "Customers" ? (
						<CustomersView
							customers={filteredCustomers}
							orders={currentOrders}
							canViewCrm={canView("CRM")}
							canInvoice={!preview && permissions.has("sales.invoice")}
							organizationId={organizationId}
							canManage={permissions.has("customers.manage")}
							previewActions={preview ? { saveCustomer: savePreviewCustomer, removeCustomer: removePreviewCustomer } : undefined}
							onSaved={() => {
								clearDashboardCache();
								if (!preview) setLoading(true);
								setDataRefreshKey((value) => value + 1);
							}}
						/>
					) : activeSection === "CRM" ? (
						<CrmView organizationId={organizationId} customers={currentCustomers} orders={currentOrders} members={members} canManage={!preview && permissions.has("crm.manage")} currency={currency} onSaved={() => { clearDashboardCache(); setDataRefreshKey((value) => value + 1); }} />
					) : activeSection === "My Work" ? (
						<MyWorkView organizationId={organizationId} focusId={workFocusId} />
					) : activeSection === "Reports" ? (
						<div>
						<ReportsView
							trend={currentTrend}
							topProducts={currentTopProducts}
							currency={currency}
							organizationName={organization?.name ?? "BizFlow preview"}
						/>
						{crmSummary && <Card className="mt-6"><CardHeader><CardTitle>CRM performance</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-3"><p>Open pipeline: {money(crmSummary.pipeline_value, currency)}</p><p>Lead conversion: {crmSummary.conversion_rate}%</p><p>Overdue follow-ups: {crmSummary.overdue_follow_ups}</p></CardContent></Card>}
						</div>
					) : activeSection === "Administration" ? (
						<Card><CardHeader><CardTitle>Administrator</CardTitle><CardDescription>Admin access in the sample workspace.</CardDescription></CardHeader><CardContent className="grid gap-4 sm:grid-cols-3"><div className="rounded-lg border border-border p-4"><p className="font-medium">Products</p><p className="mt-1 text-sm text-muted-foreground">Add, edit, and remove sample products.</p><Button size="sm" className="mt-4" onClick={() => selectSection("Products")}>Manage products</Button></div><div className="rounded-lg border border-border p-4"><p className="font-medium">Customers</p><p className="mt-1 text-sm text-muted-foreground">Manage sample customer records.</p><Button size="sm" className="mt-4" onClick={() => selectSection("Customers")}>Manage customers</Button></div><div className="rounded-lg border border-border p-4"><p className="font-medium">Members</p><p className="mt-1 text-sm text-muted-foreground">View workspace members and roles.</p><Button size="sm" className="mt-4" onClick={() => selectSection("Members")}>View members</Button></div></CardContent></Card>
					) : activeSection === "Organization" ? (
						<OrganizationView
							organization={preview ? previewOrganization : organizationDetails}
							canUpdate={!preview && permissions.has("organizations.update")}
							onSaved={() => {
								clearDashboardCache();
								setLoading(true);
								setRetryKey((value) => value + 1);
							}}
						/>
					) : activeSection === "Members" ? (
						<MembersView members={filteredMembers} />
					) : (
						<OrdersView
							orders={filteredOrders}
							products={currentProducts}
							customers={currentCustomers}
							organizationId={organizationId}
							currency={currency}
							actions={{
								manage: permissions.has("sales.manage"),
								confirm: permissions.has("sales.confirm"),
								cancel: permissions.has("sales.cancel"),
								invoice: !preview && permissions.has("sales.invoice"),
							}}
							previewActions={preview ? { saveOrder: savePreviewOrder, changeStatus: changePreviewOrderStatus } : undefined}
							onSaved={() => {
								clearDashboardCache();
								if (!preview) setLoading(true);
								setDataRefreshKey((value) => value + 1);
							}}
						/>
					)}
				</main>
			</div>
		</div>
	);
}

function SectionSkeleton({ section }: { section: Section }) {
	const analytics = section === "Overview" || section === "Reports";
	return (
		<div role="status" aria-label={`Loading ${section}`} aria-busy="true" className="space-y-6">
			<span className="sr-only">Loading {section}...</span>
			{analytics && (
				<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
					{Array.from({ length: 4 }, (_, index) => (
						<Card key={index} className="gap-4 p-6">
							<Skeleton className="h-4 w-24" />
							<Skeleton className="h-8 w-32" />
							<Skeleton className="h-3 w-20" />
						</Card>
					))}
				</div>
			)}
			<Card className="p-6" aria-hidden="true">
				<Skeleton className="h-6 w-44" />
				<Skeleton className="h-4 w-64 max-w-full" />
				{analytics ? (
					<Skeleton className="mt-3 h-56 w-full" />
				) : (
					<div className="mt-3 space-y-4">
						{Array.from({ length: 5 }, (_, index) => (
							<div key={index} className="flex items-center justify-between gap-4 border-t border-border pt-4">
								<Skeleton className="h-5 w-1/3" />
								<Skeleton className="h-5 w-1/4" />
								<Skeleton className="h-5 w-20" />
							</div>
						))}
					</div>
				)}
			</Card>
		</div>
	);
}

function Overview({
	summary,
	crmSummary,
	trend,
	orders,
	products,
	currency,
	onNavigate,
	canView,
}: {
	summary?: DashboardSummary;
	crmSummary?: CrmSummary;
	trend: SalesTrend[];
	orders: OrderRow[];
	products: ProductRow[];
	currency: string;
	onNavigate: (section: Section) => void;
	canView: (section: Section) => boolean;
}) {
	const stats = [
		{
			label: "Total revenue",
			value: money(summary?.total_sales ?? "0", currency),
			icon: ChartNoAxesCombined,
			note: "Confirmed sales",
			accent: "text-[#178458] bg-[#e4f4e9] dark:bg-primary/10",
		},
		{
			label: "Orders",
			value: summary?.total_orders ?? 0,
			icon: ShoppingBag,
			note: "Confirmed orders",
			accent: "text-[#8063b6] bg-[#f0eafb] dark:bg-violet-500/10",
		},
		{
			label: "Customers",
			value: summary?.total_customers ?? 0,
			icon: Users,
			note: "Active relationships",
			accent: "text-[#d08a3e] bg-[#fff2dd] dark:bg-orange-500/10",
		},
		{
			label: "Products",
			value: summary?.total_products ?? 0,
			icon: Boxes,
			note: `${summary?.low_stock_products ?? 0} need attention`,
			accent: "text-[#5085bd] bg-[#e7f2fd] dark:bg-blue-500/10",
		},
	];
	if (crmSummary) stats.push({ label: "Overdue follow-ups", value: crmSummary.overdue_follow_ups, icon: Activity, note: "CRM tasks needing attention", accent: "text-[#b45309] bg-[#fff2dd] dark:bg-orange-500/10" });
	const shownTrend = trend
		.slice(-6)
		.map((item, index) => ({
			...item,
			label: new Intl.DateTimeFormat("en-US", {
				month: "short",
				year: "2-digit",
			}).format(new Date(`${item.month}-01`)),
			value: Number(item.sales),
			fill: salesColors[index % salesColors.length],
		}))
		.filter((item) => item.value > 0);
	const periodTotal = shownTrend.reduce((total, item) => total + item.value, 0);
	return (
		<div className="space-y-6">
			<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
				{stats.map(({ label, value, icon: Icon, note, accent }) => (
					<Card key={label} className="gap-0 bg-card py-5">
						<CardContent className="flex items-start justify-between">
							<div>
								<p className="text-sm text-muted-foreground">{label}</p>
								<p className="mt-3 text-2xl font-semibold tracking-tight">
									{value}
								</p>
								<p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
									<ArrowUpRight className="size-3 text-primary" />
									{note}
								</p>
							</div>
							<span
								className={`flex size-10 items-center justify-center rounded-2xl ${accent}`}>
								<Icon className="size-5" />
							</span>
						</CardContent>
					</Card>
				))}
			</div>
			<div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
				<Card>
					<CardHeader className="flex flex-row items-start justify-between">
						<div>
							<CardTitle>Sales performance</CardTitle>
							<CardDescription className="mt-1">
								Revenue mix by month
							</CardDescription>
						</div>
						<span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
							Latest 6 months
						</span>
					</CardHeader>
					<CardContent>
						{shownTrend.length ? (
							<div className="grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_minmax(220px,0.8fr)]">
								<div className="relative mx-auto size-[260px] max-w-full">
									<ChartContainer
										config={salesChartConfig}
										className="size-full"
										initialDimension={{ width: 260, height: 260 }}>
										<PieChart>
											<ChartTooltip
												content={<ChartTooltipContent hideLabel />}
											/>
											<Pie
												data={shownTrend}
												dataKey="value"
												nameKey="label"
												innerRadius={76}
												outerRadius={108}
												paddingAngle={2}
												strokeWidth={0}
												isAnimationActive={false}>
												{shownTrend.map((item) => (
													<Cell key={item.month} fill={item.fill} />
												))}
											</Pie>
										</PieChart>
									</ChartContainer>
									<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
										<span className="text-xs text-muted-foreground">
											Period sales
										</span>
										<strong className="mt-1 max-w-[140px] break-words text-base font-semibold tracking-tight">
											{money(String(periodTotal), currency)}
										</strong>
									</div>
								</div>
								<ul className="space-y-3" aria-label="Monthly sales breakdown">
									{shownTrend.map((item) => (
										<li
											key={item.month}
											className="flex items-center justify-between gap-3 text-sm">
											<span className="flex min-w-0 items-center gap-2 text-muted-foreground">
												<span
													className="size-2.5 shrink-0 rounded-full"
													style={{ backgroundColor: item.fill }}
												/>
												{item.label}
											</span>
											<span className="text-right">
												<strong className="block font-medium">
													{money(item.sales, currency)}
												</strong>
												<span className="text-xs text-muted-foreground">
													{Math.round((item.value / periodTotal) * 100)}%
												</span>
											</span>
										</li>
									))}
								</ul>
							</div>
						) : (
							<p className="flex h-56 items-center justify-center text-sm text-muted-foreground">
								No confirmed sales yet
							</p>
						)}
					</CardContent>
				</Card>
				<Card className="bg-[#e8f5ed] text-[#154b38] ring-[#d8ecdf] dark:bg-card dark:text-foreground dark:ring-foreground/10">
					<CardHeader>
						<div className="flex size-11 items-center justify-center rounded-2xl bg-white/80 text-[#217a55] dark:bg-primary/10 dark:text-primary">
							<Activity className="size-5" />
						</div>
						<CardTitle className="mt-5 text-2xl leading-tight">
							A clearer picture of your business.
						</CardTitle>
						<CardDescription className="max-w-xs leading-6 text-[#4a7362] dark:text-muted-foreground">
							Follow your sales, stock, and customers from one place.
						</CardDescription>
					</CardHeader>
					<CardContent className="mt-auto">
						<div className="rounded-2xl bg-white/70 p-4 dark:bg-background/40">
							<p className="text-xs font-medium uppercase tracking-wider text-[#5d826f] dark:text-muted-foreground">
								Average order value
							</p>
							<p className="mt-1 text-2xl font-semibold">
								{money(summary?.average_order_value ?? "0", currency)}
							</p>
						</div>
						{canView("Orders") && (
							<button
								type="button"
								onClick={() => onNavigate("Orders")}
								className="mt-5 inline-flex items-center gap-2 text-sm font-semibold hover:underline">
								Explore orders <ArrowRight className="size-4" />
							</button>
						)}
					</CardContent>
				</Card>
			</div>
			{(canView("Orders") || canView("Products")) && (
				<div className="grid gap-6 xl:grid-cols-2">
					{canView("Orders") && (
						<Card>
							<CardHeader className="flex flex-row items-center justify-between">
								<div>
									<CardTitle>Recent orders</CardTitle>
									<CardDescription className="mt-1">
										Your latest sales activity
									</CardDescription>
								</div>
								{canView("Orders") && (
									<button
										type="button"
										onClick={() => onNavigate("Orders")}
										className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
										View all <ArrowRight className="size-3" />
									</button>
								)}
							</CardHeader>
							<CardContent>
								<OrderTable orders={orders.slice(0, 5)} currency={currency} />
							</CardContent>
						</Card>
					)}
					{canView("Products") && (
						<Card>
							<CardHeader className="flex flex-row items-center justify-between">
								<div>
									<CardTitle>Stock watch</CardTitle>
									<CardDescription className="mt-1">
										Products that need attention
									</CardDescription>
								</div>
								<span className="flex size-8 items-center justify-center rounded-full bg-[#fff1df] text-[#b6782c] dark:bg-orange-500/10">
									<Package className="size-4" />
								</span>
							</CardHeader>
							<CardContent className="space-y-3">
								{products
									.filter((item) => item.stock_quantity <= item.reorder_level)
									.slice(0, 4)
									.map((item) => (
										<div
											key={item.id}
											className="flex items-center gap-3 rounded-xl border border-border p-3">
											<span className="flex size-9 items-center justify-center rounded-xl bg-muted">
												<Boxes className="size-4 text-muted-foreground" />
											</span>
											<div className="min-w-0 flex-1">
												<p className="truncate text-sm font-medium">
													{item.name}
												</p>
												<p className="text-xs text-muted-foreground">
													{item.sku}
												</p>
											</div>
											<span className="text-xs font-semibold text-[#c17a25]">
												{item.stock_quantity} left
											</span>
										</div>
									))}
								{!products.some(
									(item) => item.stock_quantity <= item.reorder_level,
								) && (
									<p className="py-8 text-center text-sm text-muted-foreground">
										Stock levels look healthy.
									</p>
								)}
								{canView("Products") && (
									<button
										type="button"
										onClick={() => onNavigate("Products")}
										className="inline-flex items-center gap-1 pt-2 text-xs font-semibold text-primary hover:underline">
										View inventory <ArrowRight className="size-3" />
									</button>
								)}
							</CardContent>
						</Card>
					)}
				</div>
			)}
		</div>
	);
}

function OrderTable({
	orders,
	currency,
}: {
	orders: OrderRow[];
	currency: string;
}) {
	if (!orders.length)
		return (
			<p className="py-10 text-center text-sm text-muted-foreground">
				No orders to show yet.
			</p>
		);
	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Order</TableHead>
					<TableHead>Date</TableHead>
					<TableHead>Status</TableHead>
					<TableHead className="text-right">Amount</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{orders.map((order) => (
					<TableRow key={order.id}>
						<TableCell className="font-semibold">
							{order.order_number}
						</TableCell>
						<TableCell className="text-muted-foreground">
							{date(order.created_at)}
						</TableCell>
						<TableCell>
							<Badge variant={statusVariant(order.status)}>
								{order.status.toLowerCase()}
							</Badge>
						</TableCell>
						<TableCell className="text-right font-medium">
							{money(order.total_amount, currency)}
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}
