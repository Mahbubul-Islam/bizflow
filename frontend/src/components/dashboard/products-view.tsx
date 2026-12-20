"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Upload } from "lucide-react";
import { FeedbackDialog } from "@/components/feedback/modal-feedback";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	apiErrorMessage,
	productsApi,
	type Category,
	type Product,
	type ProductInput,
} from "@/lib/utils";
import { InventoryManagement } from "@/components/dashboard/inventory-management";
import { PurchaseOrders } from "@/components/dashboard/purchase-orders";
import { StockMovements } from "@/components/dashboard/stock-movements";
import { AppSelect } from "@/components/forms/app-select";

function money(value: string, currency: string) {
	return new Intl.NumberFormat("en-BD", {
		style: "currency",
		currency,
		maximumFractionDigits: 0,
	}).format(Number(value));
}

const catalogCache = new Map<
	string,
	{ savedAt: number; data: Awaited<ReturnType<typeof productsApi.page>> }
>();
const catalogCacheDuration = 30_000;

export function ProductsView({
	products,
	categories,
	currency,
	organizationId,
	canManage,
	canViewPurchasing,
	search,
	onSaved,
	previewActions,
}: {
	products: Product[];
	categories: Category[];
	currency: string;
	organizationId: string;
	canManage: boolean;
	canViewPurchasing: boolean;
	search: string;
	onSaved: () => void;
	previewActions?: { saveProduct: (input: ProductInput, id?: string) => void; removeProduct: (id: string) => void };
}) {
	const [editing, setEditing] = useState<Product | null>(null);
	const [creating, setCreating] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const [success, setSuccess] = useState<string>();
	const [deleting, setDeleting] = useState<Product | null>(null);
	const [importing, setImporting] = useState(false);
	const [uploadProgress, setUploadProgress] = useState<number | null>(null);
	const [importOpen, setImportOpen] = useState(false);
	const [catalog, setCatalog] = useState<Product[]>([]);
	const [catalogPage, setCatalogPage] = useState(1);
	const [catalogNext, setCatalogNext] = useState<number | null>(null);
	const [catalogCount, setCatalogCount] = useState(0);
	const [catalogLoading, setCatalogLoading] = useState(Boolean(organizationId));
	const [catalogError, setCatalogError] = useState<string>();
	const [catalogSearch, setCatalogSearch] = useState("");
	const [categoryFilter, setCategoryFilter] = useState("");
	const [statusFilter, setStatusFilter] = useState<
		"all" | "active" | "inactive"
	>("all");
	const [stockFilter, setStockFilter] = useState<"all" | "in" | "low" | "out">(
		"all",
	);
	const [catalogRefresh, setCatalogRefresh] = useState(0);
	const [movementRefresh, setMovementRefresh] = useState(0);
	const [section, setSection] = useState<
		"catalog" | "inventory" | "purchasing" | "movements"
	>("catalog");
	const preview = !organizationId;
	function resetCatalog() {
		setCatalog([]);
		setCatalogPage(1);
		setCatalogNext(null);
		setCatalogCount(0);
		setCatalogLoading(true);
		setCatalogError(undefined);
	}
	useEffect(() => {
		const nextSearch = search.trim();
		const timer = window.setTimeout(
			() => {
				setCatalog([]);
				setCatalogPage(1);
				setCatalogNext(null);
				setCatalogCount(0);
				setCatalogSearch(nextSearch);
				setCatalogLoading(true);
				setCatalogError(undefined);
			},
			nextSearch ? 250 : 0,
		);
		return () => window.clearTimeout(timer);
	}, [search]);
	useEffect(() => {
		if (!organizationId) return;
		let active = true;
		const cacheKey = JSON.stringify([
			organizationId,
			catalogPage,
			catalogSearch,
			categoryFilter,
			statusFilter,
			stockFilter,
		]);
		const cached = catalogCache.get(cacheKey);
		const useCached =
			catalogPage === 1 &&
			cached &&
			Date.now() - cached.savedAt < catalogCacheDuration &&
			catalogRefresh === 0;
		if (useCached) {
			queueMicrotask(() => {
				if (!active) return;
				setCatalog((current) =>
					catalogPage === 1
						? cached.data.results
						: [...current, ...cached.data.results],
				);
				setCatalogNext(cached.data.next);
				setCatalogCount(cached.data.count);
				setCatalogLoading(false);
			});
		}
		if (!useCached)
			queueMicrotask(() => {
				if (active) setCatalogLoading(true);
			});
		void productsApi
			.page(organizationId, catalogPage, catalogSearch, {
				category: categoryFilter,
				status: statusFilter,
				stock: stockFilter,
			})
			.then((result) => {
				if (!active) return;
				catalogCache.set(cacheKey, { savedAt: Date.now(), data: result });
				setCatalog((current) =>
					catalogPage === 1 ? result.results : [...current, ...result.results],
				);
				setCatalogNext(result.next);
				setCatalogCount(result.count);
			})
			.catch((cause) => {
				if (active) setCatalogError(apiErrorMessage(cause));
			})
			.finally(() => {
				if (active) setCatalogLoading(false);
			});
		return () => {
			active = false;
		};
	}, [
		organizationId,
		catalogPage,
		catalogSearch,
		categoryFilter,
		statusFilter,
		stockFilter,
		catalogRefresh,
	]);
	const displayedProducts = organizationId
		? catalog
		: products.filter((product) => {
			const matchesSearch = `${product.name} ${product.sku}`
				.toLowerCase().includes(search.toLowerCase());
			const matchesCategory = !categoryFilter ||
				(categoryFilter === "none" ? !product.category : product.category === categoryFilter);
			const matchesStatus = statusFilter === "all" ||
				product.is_active === (statusFilter === "active");
			const matchesStock = stockFilter === "all" ||
				(stockFilter === "out" && product.stock_quantity === 0) ||
				(stockFilter === "low" && product.stock_quantity > 0 && product.stock_quantity <= product.reorder_level) ||
				(stockFilter === "in" && product.stock_quantity > product.reorder_level);
			return matchesSearch && matchesCategory && matchesStatus && matchesStock;
		});
	function refreshCatalog() {
		catalogCache.clear();
		resetCatalog();
		setCatalogRefresh((value) => value + 1);
	}

	async function save(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		const value = (name: string) => String(form.get(name) ?? "").trim();
		const input: ProductInput = {
			name: value("name"),
			sku: value("sku"),
			category: value("category") || null,
			cost_price: value("cost_price"),
			selling_price: value("selling_price"),
			reorder_level: Number(value("reorder_level")),
			description: value("description"),
		};
		setBusy(true);
		setError(undefined);
		try {
			if (previewActions) {
				previewActions.saveProduct(input, editing?.id);
			} else if (editing) {
				const updated = await productsApi.update(
					organizationId,
					editing.id,
					input,
				);
				setCatalog((current) =>
					current.map((product) =>
						product.id === updated.id ? updated : product,
					),
				);
				catalogCache.clear();
			} else {
				await productsApi.create(organizationId, input);
				refreshCatalog();
			}
			setSuccess(editing ? "Product updated." : "Product created.");
			setEditing(null);
			setCreating(false);
			onSaved();
		} catch (cause) {
			setError(apiErrorMessage(cause));
		} finally {
			setBusy(false);
		}
	}

	async function importFile(file: File) {
		setImporting(true);
		setUploadProgress(0);
		setError(undefined);
		setSuccess(undefined);
		try {
			const result = await productsApi.importFile(organizationId, file, setUploadProgress);
			setSuccess(
				`${result.created} products and their opening stock imported.`,
			);
			onSaved();
			refreshCatalog();
			setMovementRefresh((value) => value + 1);
		} catch (cause) {
			setError(apiErrorMessage(cause));
		} finally {
			setImporting(false);
			setUploadProgress(null);
		}
	}

	function productForm() {
		return (
			<form
				key={editing?.id ?? "new"}
				onSubmit={(event) => void save(event)}
				className="grid gap-4 sm:grid-cols-2">
				<div>
					<Label htmlFor="product-name">Product name</Label>
					<Input
						id="product-name"
						name="name"
						defaultValue={editing?.name ?? ""}
						required
						maxLength={255}
						className="mt-2"
					/>
				</div>
				<div>
					<Label htmlFor="product-sku">SKU</Label>
					<Input
						id="product-sku"
						name="sku"
						defaultValue={editing?.sku ?? ""}
						required
						className="mt-2"
					/>
				</div>
				<div>
					<Label htmlFor="product-category">Category</Label>
					<AppSelect
						id="product-category"
						name="category"
						defaultValue={editing?.category ?? ""}
						options={[
							{ value: "", label: "No category" },
							...categories
								.filter((item) => item.is_active)
								.map((item) => ({ value: item.id, label: item.name })),
						]}
						placeholder="No category"
						className="mt-2 w-full"
					/>
				</div>
				<div>
					<Label htmlFor="product-reorder">Reorder level</Label>
					<Input
						id="product-reorder"
						name="reorder_level"
						type="number"
						min="0"
						step="1"
						defaultValue={editing?.reorder_level ?? 5}
						required
						className="mt-2"
					/>
				</div>
				<div>
					<Label htmlFor="product-cost">Cost price</Label>
					<Input
						id="product-cost"
						name="cost_price"
						type="number"
						min="0"
						step="0.01"
						defaultValue={editing?.cost_price ?? ""}
						required
						className="mt-2"
					/>
				</div>
				<div>
					<Label htmlFor="product-price">Selling price</Label>
					<Input
						id="product-price"
						name="selling_price"
						type="number"
						min="0"
						step="0.01"
						defaultValue={editing?.selling_price ?? ""}
						required
						className="mt-2"
					/>
				</div>
				<div className="sm:col-span-2">
					<Label htmlFor="product-description">Description</Label>
					<Textarea
						id="product-description"
						name="description"
						defaultValue={editing?.description ?? ""}
						className="mt-2"
					/>
				</div>
				<div className="flex gap-2 sm:col-span-2">
					<Button type="submit" disabled={busy}>
						{busy ? "Saving..." : editing ? "Save changes" : "Create product"}
					</Button>
					<Button
						type="button"
						variant="outline"
						disabled={busy}
						onClick={() => {
							setEditing(null);
							setCreating(false);
						}}>
						Cancel
					</Button>
				</div>
			</form>
		);
	}

	return (
		<div className="space-y-6">
			<FeedbackDialog
				open={!!error}
				title="Product could not be saved"
				message={error}
				onClose={() => setError(undefined)}
			/>
			<FeedbackDialog
				open={!!deleting}
				title="Remove product"
				message={`Remove ${deleting?.name ?? "this product"} from the active catalog?`}
				onClose={() => setDeleting(null)}
				action={{
					label: "Remove",
					onClick: () => {
						const product = deleting;
						setDeleting(null);
						if (!product) return;
						setBusy(true);
						if (previewActions) {
							previewActions.removeProduct(product.id);
							setSuccess("Product removed from this preview.");
							setBusy(false);
							return;
						}
						void productsApi
							.remove(organizationId, product.id)
							.then(() => {
								setSuccess("Product removed.");
								refreshCatalog();
								onSaved();
							})
							.catch((cause) => setError(apiErrorMessage(cause)))
							.finally(() => setBusy(false));
					},
				}}
			/>
			{success && (
				<p
					role="status"
					className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">
					{success}
				</p>
			)}
			<div className="flex flex-wrap items-center justify-between gap-3">
				<nav
					aria-label="Product workflows"
					className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
					{(
						[
							["catalog", "Catalog"],
							...(canManage || preview ? [["inventory", "Inventory"]] : []),
							...(canViewPurchasing || preview
								? [
										["purchasing", "Purchase orders"],
										["movements", "Stock history"],
									]
								: []),
						] as const
					).map(([value, label]) => (
						<Button
							key={value}
							type="button"
							size="sm"
							variant={section === value ? "default" : "ghost"}
							aria-current={section === value ? "page" : undefined}
							onClick={() => setSection(value as typeof section)}>
							{label}
						</Button>
					))}
				</nav>
				{canManage && section === "catalog" && (
					<Button
						onClick={() => {
							setEditing(null);
							setCreating(true);
							setSuccess(undefined);
						}}
						disabled={busy}>
						<Plus className="size-4" /> Add product
					</Button>
				)}
			</div>
			<Dialog
				open={canManage && creating}
				onOpenChange={(open) => {
					if (!open && !busy) setCreating(false);
				}}>
				<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
					<DialogHeader>
						<DialogTitle>Add product</DialogTitle>
						<DialogDescription>
							Stock quantity is managed separately from product details.
						</DialogDescription>
					</DialogHeader>
					{creating && productForm()}
				</DialogContent>
			</Dialog>
			{canManage && !preview && section === "catalog" && (
				<Card>
					<CardHeader className="flex flex-row items-center justify-between gap-4">
						<div>
							<CardTitle>Import products with stock</CardTitle>
							<CardDescription>
								Upload a CSV or Excel file with opening stock.
							</CardDescription>
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							aria-expanded={importOpen}
							onClick={() => setImportOpen((open) => !open)}>
							{importOpen ? "Hide" : "Show"}
						</Button>
					</CardHeader>
					{importOpen && (
						<CardContent className="space-y-3">
							<p className="text-sm text-muted-foreground">
								Required columns: name, sku, cost_price, selling_price,
								stock_quantity. Optional: reorder_level, description, category.
								Missing categories are created automatically. Each SKU must be unique. The first sheet is used, with up to 500
								products per file.
							</p>
							{categories.some((item) => item.is_active) && (
								<p className="text-xs text-muted-foreground">
									Available categories:{" "}
									{categories
										.filter((item) => item.is_active)
										.map((item) => item.name)
										.join(", ")}
								</p>
							)}
							<div className="flex flex-wrap items-center gap-3">
								<label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
									<Upload className="size-4" />
									{importing ? "Importing..." : "Choose CSV or Excel file"}
									<input
										type="file"
										accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
										className="sr-only"
										disabled={importing || busy}
										onChange={(event) => {
											const file = event.target.files?.[0];
											event.target.value = "";
											if (file) void importFile(file);
										}}
									/>
								</label>
								<a
									className="text-sm font-medium text-primary underline-offset-4 hover:underline"
									download="bizflow-products-template.csv"
									href="data:text/csv;charset=utf-8,name%2Csku%2Ccost_price%2Cselling_price%2Cstock_quantity%2Creorder_level%2Cdescription%2Ccategory%0AExample%20product%2CEX-001%2C10.00%2C15.00%2C25%2C5%2C%2C">
									Download CSV template
								</a>
							</div>
							{importing && (
								<div role="status" className="space-y-1 text-sm">
									<p>{uploadProgress === 100 ? "Upload complete. Importing products and categories..." : `Uploading file: ${uploadProgress ?? 0}%`}</p>
									<progress className="w-full" max={100} value={uploadProgress ?? 0} aria-label="Excel upload progress" />
								</div>
							)}
						</CardContent>
					)}
				</Card>
			)}
			<Dialog
				open={canManage && editing !== null}
				onOpenChange={(open) => {
					if (!open && !busy) setEditing(null);
				}}>
				<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
					<DialogHeader>
						<DialogTitle>Edit {editing?.name}</DialogTitle>
						<DialogDescription>
							Stock quantity is managed separately from product details.
						</DialogDescription>
					</DialogHeader>
					{editing && productForm()}
				</DialogContent>
			</Dialog>
			{section === "catalog" && (
				<Card>
					<CardHeader>
						<CardTitle>Product catalog</CardTitle>
						<CardDescription>
							Prices and current stock in one place.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="mb-4 grid gap-3 sm:grid-cols-3">
							<div>
								<Label htmlFor="catalog-category">Category</Label>
								<AppSelect
									id="catalog-category"
									value={categoryFilter}
									onValueChange={(value) => {
										if (value === categoryFilter) return;
										resetCatalog();
										setCategoryFilter(value);
									}}
									options={[
										{ value: "", label: "All categories" },
										{ value: "none", label: "No category" },
										...categories.map((category) => ({
											value: category.id,
											label: category.name,
										})),
									]}
									placeholder="All categories"
									className="mt-1 w-full"
								/>
							</div>
							<div>
								<Label htmlFor="catalog-status">Status</Label>
								<AppSelect
									id="catalog-status"
									value={statusFilter}
									onValueChange={(value) => {
										if (value === statusFilter) return;
										resetCatalog();
										setStatusFilter(value as typeof statusFilter);
									}}
									options={[
										{ value: "all", label: "All products" },
										{ value: "active", label: "Active" },
										{ value: "inactive", label: "Inactive" },
									]}
									placeholder="All products"
									className="mt-1 w-full"
								/>
							</div>
							<div>
								<Label htmlFor="catalog-stock">Stock</Label>
								<AppSelect
									id="catalog-stock"
									value={stockFilter}
									onValueChange={(value) => {
										if (value === stockFilter) return;
										resetCatalog();
										setStockFilter(value as typeof stockFilter);
									}}
									options={[
										{ value: "all", label: "Any stock level" },
										{ value: "in", label: "Above reorder level" },
										{ value: "low", label: "Low stock" },
										{ value: "out", label: "Out of stock" },
									]}
									placeholder="Any stock level"
									className="mt-1 w-full"
								/>
							</div>
						</div>
						{displayedProducts.length ? (
							<div className="overflow-x-auto">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Product</TableHead>
											<TableHead>SKU</TableHead>
											<TableHead>Category</TableHead>
											<TableHead>Status</TableHead>
											<TableHead>Price</TableHead>
											<TableHead className="text-right">Stock</TableHead>
											{canManage && (
												<TableHead className="text-right">Action</TableHead>
											)}
										</TableRow>
									</TableHeader>
									<TableBody>
										{displayedProducts.map((product) => (
											<TableRow key={product.id}>
												<TableCell className="font-semibold">
													{product.name}
												</TableCell>
												<TableCell className="text-muted-foreground">
													{product.sku}
												</TableCell>
												<TableCell className="text-muted-foreground">
													{categories.find((category) => category.id === product.category)?.name ?? "Uncategorized"}
												</TableCell>
												<TableCell>
													<Badge variant={product.is_active ? "secondary" : "outline"}>
														{product.is_active ? "Active" : "Inactive"}
													</Badge>
												</TableCell>
												<TableCell>
													{money(product.selling_price, currency)}
												</TableCell>
												<TableCell className="text-right">
													<Badge
														variant={
																	product.stock_quantity <= product.reorder_level
																? "destructive"
																: "secondary"
														}>
																{product.stock_quantity === 0 ? "Out of stock" : `${product.stock_quantity} in stock`}
													</Badge>
												</TableCell>
												{canManage && (
													<TableCell className="space-x-1 text-right">
														<Button
															size="xs"
															variant="outline"
															onClick={() => {
																setEditing(product);
																setCreating(false);
																setSuccess(undefined);
															}}>
															Edit
														</Button>
														{product.is_active && (
															<Button
																size="xs"
																variant="ghost"
																disabled={busy}
																onClick={() => setDeleting(product)}>
																Remove
															</Button>
														)}
													</TableCell>
												)}
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>
						) : (
							<p className="py-12 text-center text-sm text-muted-foreground">
								{catalogLoading ? "Loading products..." : "No products found."}
							</p>
						)}
						{catalogError && (
							<p role="alert" className="mt-3 text-sm text-destructive">
								{catalogError}
							</p>
						)}
						{organizationId && (
							<div className="mt-4 flex items-center justify-between gap-3">
								<p className="text-xs text-muted-foreground">
									Showing {displayedProducts.length} of {catalogCount} products
								</p>
								{catalogNext && (
									<Button
										type="button"
										variant="outline"
										disabled={catalogLoading}
										onClick={() => {
											setCatalogLoading(true);
											setCatalogError(undefined);
											setCatalogPage(catalogNext);
										}}>
										{catalogLoading ? "Loading..." : "Load more"}
									</Button>
								)}
							</div>
						)}
					</CardContent>
				</Card>
			)}
			{preview && section !== "catalog" && (
				<PreviewProductWorkflow
					section={section}
					products={displayedProducts}
					categories={categories}
					currency={currency}
				/>
			)}
			{!preview && canManage && section === "inventory" && (
				<InventoryManagement
					categories={categories}
					organizationId={organizationId}
					onSaved={() => {
						onSaved();
						refreshCatalog();
						setMovementRefresh((value) => value + 1);
					}}
				/>
			)}
			{!preview && canViewPurchasing && section === "purchasing" && (
				<PurchaseOrders
					organizationId={organizationId}
					canManage={canManage}
					onSaved={() => {
						onSaved();
						refreshCatalog();
						setMovementRefresh((value) => value + 1);
					}}
				/>
			)}
			{!preview && canViewPurchasing && section === "movements" && (
				<StockMovements
					organizationId={organizationId}
					refreshKey={movementRefresh}
				/>
			)}
		</div>
	);
}

function PreviewProductWorkflow({
	section, products, categories, currency,
}: {
	section: "inventory" | "purchasing" | "movements";
	products: Product[];
	categories: Category[];
	currency: string;
}) {
	const activeProducts = products.filter((product) => product.is_active);
	const lowStock = activeProducts.filter((product) => product.stock_quantity <= product.reorder_level);
	if (section === "inventory") {
		return (
			<div className="grid gap-6 xl:grid-cols-2">
				<Card>
					<CardHeader><CardTitle>Categories</CardTitle><CardDescription>How products are organized in this sample workspace.</CardDescription></CardHeader>
					<CardContent className="space-y-3">
						{categories.map((category) => (
							<div key={category.id} className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
								<div><p className="font-medium">{category.name}</p><p className="text-xs text-muted-foreground">{category.description}</p></div>
								<Badge variant="secondary">{products.filter((product) => product.category === category.id).length} products</Badge>
							</div>
						))}
					</CardContent>
				</Card>
				<Card>
					<CardHeader><CardTitle>Stock levels</CardTitle><CardDescription>Sample inventory and reorder points.</CardDescription></CardHeader>
					<CardContent className="space-y-3">
						{activeProducts.map((product) => (
							<div key={product.id} className="flex items-center justify-between gap-3 border-b border-border pb-3 text-sm last:border-0">
								<span className="font-medium">{product.name}</span>
								<span className={product.stock_quantity <= product.reorder_level ? "text-destructive" : "text-muted-foreground"}>{product.stock_quantity} available · reorder at {product.reorder_level}</span>
							</div>
						))}
					</CardContent>
				</Card>
			</div>
		);
	}
	if (section === "purchasing") {
		return (
			<div className="space-y-6">
				<Card>
					<CardHeader><CardTitle>Low stock and purchasing</CardTitle><CardDescription>These sample products are at or below their reorder levels.</CardDescription></CardHeader>
					<CardContent className="space-y-3">
						{lowStock.length ? lowStock.map((product) => (
							<div key={product.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3 text-sm">
								<div><p className="font-medium">{product.name}</p><p className="text-xs text-muted-foreground">{product.sku} · {money(product.cost_price, currency)} unit cost</p></div>
								<Badge variant="destructive">{product.stock_quantity} left</Badge>
							</div>
						)) : <p className="text-sm text-muted-foreground">No products need restocking.</p>}
					</CardContent>
				</Card>
				<Card>
					<CardHeader><CardTitle>Sample purchase orders</CardTitle><CardDescription>Example supplier orders for this workspace.</CardDescription></CardHeader>
					<CardContent className="space-y-3 text-sm">
						<div className="flex justify-between rounded-lg border border-border px-4 py-3"><span>Dhaka Office Supply · Desk Organizer</span><Badge variant="secondary">Ordered</Badge></div>
						<div className="flex justify-between rounded-lg border border-border px-4 py-3"><span>Tech Source BD · USB-C Hub</span><Badge variant="outline">Partially received</Badge></div>
					</CardContent>
				</Card>
			</div>
		);
	}
	const movements = [
		{ product: "Premium Notebook", reason: "Opening stock", change: 42, stock: 42 },
		{ product: "Desk Organizer", reason: "Sale", change: -3, stock: 7 },
		{ product: "Wireless Keyboard", reason: "Supplier receipt", change: 12, stock: 18 },
		{ product: "Ceramic Mug", reason: "Sale", change: -2, stock: 5 },
		{ product: "Gel Pen Set", reason: "Stock adjustment", change: 8, stock: 64 },
	].filter((movement) => products.some((product) => product.name === movement.product));
	return (
		<Card>
			<CardHeader><CardTitle>Stock movements</CardTitle><CardDescription>Example receipts, sales, and adjustments.</CardDescription></CardHeader>
			<CardContent>
				<div className="overflow-x-auto"><Table>
					<TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Reason</TableHead><TableHead className="text-right">Change</TableHead><TableHead className="text-right">Stock after</TableHead></TableRow></TableHeader>
					<TableBody>{movements.map((movement) => (
						<TableRow key={movement.product}><TableCell className="font-medium">{movement.product}</TableCell><TableCell>{movement.reason}</TableCell><TableCell className={`text-right ${movement.change < 0 ? "text-destructive" : "text-emerald-600"}`}>{movement.change > 0 ? "+" : ""}{movement.change}</TableCell><TableCell className="text-right">{movement.stock}</TableCell></TableRow>
					))}</TableBody>
				</Table></div>
				{movements.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No matching stock movements.</p>}
			</CardContent>
		</Card>
	);
}
