# Gerex: project and development notes

## What the project does

Gerex is a small web application for managing a product catalogue. Users can:

- View, search, and paginate through products.
- Create, edit, and delete products.
- Assign each product to a family and optionally provide an image URL.
- Store a price and mark products visible or hidden.
- Define typed product attributes and enter values for each product.
- Filter and sort the catalogue, choose visible columns, and perform bulk actions.
- Export the filtered catalogue or selected products to Excel (`.xlsx`).
- Create, rename, and delete product families.
- See how many products belong to each family. A family with products cannot be deleted through the family management page.

The root URL (`/`) redirects to the product list.

## Frontend

The frontend is built with React, Inertia.js, Vite, and Tailwind CSS.

- `resources/js/app.jsx` starts the Inertia React application and resolves page components.
- `resources/js/Layouts/AppLayout.jsx` provides the shared header, navigation, and success/error notifications.
- `resources/js/Pages/Products/Index.jsx` renders the product table, per-column filters, sorting, pagination, column chooser, bulk actions, context menu, and export controls.
- `resources/js/Pages/Products/Create.jsx`, `Edit.jsx`, and `FeatureInputs.jsx` render product forms, including fields for configured attributes.
- `resources/js/Pages/Families/Index.jsx` renders family creation, editing, deletion, and product counts.
- `resources/js/Pages/ProductFeatures/Index.jsx` manages the configurable product attributes.
- `resources/css/app.css` contains the shared visual styles. It was updated to give the app a simpler, more modern, responsive appearance.

The UI sends requests through Inertia instead of implementing a separate JSON API. For example, a product form submits to Laravel, and Inertia renders the page data Laravel sends back. Search and table filters send an Inertia request after a short debounce.

## Backend

The backend is Laravel and PHP.

- `routes/web.php` maps the product and family URLs to their controllers.
- `app/Http/Controllers/ProductController.php` loads and filters products, validates product forms, and handles create/update/delete, duplication, bulk operations, and exports.
- `app/Http/Controllers/FamilyController.php` loads families and product counts, validates family names, and handles family create/update/delete operations.
- `app/Http/Controllers/ProductFeatureController.php` manages attribute definitions.
- `app/Services/ProductCatalogQuery.php` builds the server-side filtered and sorted catalogue query.
- `app/Services/XlsxProductExport.php` creates Excel-compatible `.xlsx` downloads.
- `app/Models/Product.php` and `app/Models/Family.php` define the Eloquent database relationships.
- `database/migrations/` defines the tables and their columns.

The database has a one-to-many relationship: a family can have many products, and each product belongs to one family. Products store a name, optional image URL, price, visibility, and a `family_id`. Configurable attribute definitions and per-product values are stored separately, with typed value columns for text, number, date, boolean, single-choice, and multiple-choice data. Laravel validates input before saving it. The catalogue is paginated, with 25 rows per page by default and a configurable page size from 1 to 250.

## How frontend and backend work together

1. A browser visits a route, such as `GET /products`.
2. Laravel routes the request to a controller. The controller reads or updates database records through Eloquent models.
3. For a page request, the controller and catalogue query return an Inertia page name and props (the data the page needs), such as the paginated products, attribute definitions, and active filters.
4. Inertia connects that response to the matching React component under `resources/js/Pages/`.
5. When a user searches, filters, sorts, changes page size, or submits a form, React sends a request to the Laravel route. Laravel queries, validates, and processes it, then returns updated page data or redirects with a flash message. Search and table updates refresh only the relevant Inertia props, without a full page reload.

This keeps routing, validation, and database operations in Laravel, while React handles the interactive page display and state.

## Product catalogue capabilities

- **Product fields and attributes:** Each product has fixed name, image URL, family, price, and visibility fields. Administrators can define additional text, number, date, boolean, single-select, or multi-select attributes from **Manage attributes**.
- **Filters and sorting:** Search is debounced. Each visible column has a type-appropriate filter: text match modes, family/visibility/choice selectors, and numeric or date comparisons/ranges, including empty-value checks. Columns can be sorted.
- **Pagination:** Choose a preset page size or enter a custom size (1–250); pagination and active filters are reflected in the URL.
- **Bulk operations:** Select rows to change price or another supported field, change family, show/hide, or delete products. Hiding sets the visibility flag; it does not delete the product.
- **Context menu:** A row's menu provides product actions such as edit, duplicate, and delete.
- **Excel export:** Export all products matching the current search and filters, or export selected products. Exports are `.xlsx` files and are generated by the backend.
- **Column chooser:** Show or hide columns. The preference is saved in browser `localStorage`, so it is per browser rather than a server-side user setting.

## Possible next improvements

- Import products from CSV/XLSX with a preview, validation, and duplicate handling.
- Add authentication and permissions, then save column layouts and filter views per user.
- Record an audit trail and offer undo for destructive bulk actions.
- Define a currency for prices; the current price field is numeric and does not assume one.
- Queue exports if catalogue size makes generating a workbook during a web request too slow.

## Real-time search and debounce

The product search waits 300 milliseconds after the last keystroke before sending a request. This delay is called **debouncing**: if more typing happens during the delay, the previous timer is cancelled and the delay starts again. The backend therefore receives one search request after a pause in typing, rather than a request for every character. Clearing the search uses the same flow and returns to the full product list.

Debouncing reduces unnecessary browser-to-server requests; it does not make an individual database query faster. The backend searches product names and related family names, uses case-insensitive matching, and still paginates results.

## Ways to accelerate search

For this catalogue size, debounce and pagination are likely sufficient. If the dataset or traffic grows, possible improvements include:

1. **Measure first.** Log or inspect slow queries and use the database's `EXPLAIN` tools before adding indexes.
2. **Add the right indexes.** An index on `products.family_id` helps the product-to-family relationship. A normal B-tree index on names may help exact or prefix searches, but generally will not speed up the current contains search (`%term%`).
3. **Use a substring-search index for PostgreSQL.** The `pg_trgm` extension with GIN or GiST indexes can accelerate `ILIKE '%term%'` searches. This requires enabling the extension and adding a database migration.
4. **Consider full-text search** if the desired behavior becomes token-based matching, ranking, or stemming rather than matching any substring.
5. **Use a dedicated search service** such as Laravel Scout with Meilisearch or Typesense for a much larger catalogue, advanced relevance, typo tolerance, or high search traffic. This adds infrastructure and indexing/synchronization work.
6. **Keep result payloads small.** Continue selecting only fields needed by the table, retaining pagination, and returning only the Inertia props needed for search.

The right next step is usually measuring the current query, then adding a PostgreSQL trigram index if substring matching is the bottleneck. A debounce remains useful regardless: it limits duplicate requests but is not a substitute for database indexing.

## Main commands

Run these commands from the project root in PowerShell.

### Prerequisites

- PHP 8.3 or later
- Composer
- Node.js and npm
- A database matching the settings in `.env`

### First-time setup

The project defines a setup script:

```powershell
composer run setup
```

It installs Composer and npm dependencies, creates `.env` from `.env.example` if `.env` is absent, generates the Laravel application key, runs migrations, and builds the frontend. Make sure the database is configured and available before migrations run.

### Start development

The Composer development script starts the project's Laravel development processes:

```powershell
composer run dev
```

Open the local URL printed in the terminal. Leave this command running while using the app.

Alternatively, run the web server and Vite separately in two terminals:

```powershell
# Terminal 1: Laravel web server
php artisan serve
```

```powershell
# Terminal 2: Vite frontend development server
npm run dev
```

### Other useful commands

```powershell
# Rebuild optimized frontend assets
npm run build

# Check whether database migrations have been applied
php artisan migrate:status

# Apply pending database migrations
php artisan migrate

# Seed the database to at least 100 products; safe to rerun
php artisan db:seed

# Run the Laravel test suite
php artisan test
```

## Database configuration note

The checked-in `.env.example` defaults to SQLite, while the current local `.env` is configured for PostgreSQL (`gerex` on `127.0.0.1:5432`). Laravel uses `.env` when running the application; ensure that database exists and the credentials are correct.

The product search uses PostgreSQL's `ILIKE` operator when connected to PostgreSQL and `LIKE` for other configured database drivers.
