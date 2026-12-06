// Command docgen men-generate dokumen teknis dari kode sumber.
//
// Dokumen yang dihasilkan:
//   - docs/RBAC.md          — matriks role → endpoint (dari app/routes/routes.go)
//   - docs/API-REFERENCE.md — daftar endpoint (dari app/routes/routes.go)
//   - docs/DATA-MODEL.md    — skema model & relasi (dari app/models)
//
// Jalankan dari folder backend/:
//
//	go run ./cmd/docgen
//
// atau lewat Makefile: make docs
package main

import (
	"flag"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"

	"gorm.io/gorm/schema"

	"sim-sekolah/app/models"
)

// ── Struktur data route ─────────────────────────────────────────

type route struct {
	Method  string
	Path    string
	Handler string
	Roles   []string
	Action  string
}

type group struct {
	prefix string
	roles  []string
}

// roleMap memetakan nama konstanta role di kode ke nilai string-nya.
var roleMap = map[string]string{
	"RoleAdmin":         models.RoleAdmin,
	"RoleKepalaSekolah": models.RoleKepalaSekolah,
	"RoleGuru":          models.RoleGuru,
	"RoleWaliKelas":     models.RoleWaliKelas,
	"RoleSiswa":         models.RoleSiswa,
	"RoleOrangTua":      models.RoleOrangTua,
}

func main() {
	routesPath := flag.String("routes", filepath.Join("app", "routes", "routes.go"), "path ke routes.go relatif terhadap cwd")
	outDir := flag.String("out", filepath.Join("..", "docs"), "folder output dokumen")
	flag.Parse()

	routes, err := parseRoutes(*routesPath)
	if err != nil {
		fmt.Fprintf(os.Stderr, "gagal mem-parsing route: %v\n", err)
		os.Exit(1)
	}
	if len(routes) == 0 {
		fmt.Fprintln(os.Stderr, "tidak ada route yang terdeteksi")
		os.Exit(1)
	}

	if err := os.MkdirAll(*outDir, 0o755); err != nil {
		fmt.Fprintf(os.Stderr, "gagal membuat folder output: %v\n", err)
		os.Exit(1)
	}

	out := map[string]string{
		"RBAC.md":          generateRBAC(routes),
		"API-REFERENCE.md": generateAPIReference(routes),
		"DATA-MODEL.md":    generateDataModel(),
	}

	for name, content := range out {
		path := filepath.Join(*outDir, name)
		if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
			fmt.Fprintf(os.Stderr, "gagal menulis %s: %v\n", path, err)
			os.Exit(1)
		}
		fmt.Printf("✔ %s (%d route)\n", path, len(routes))
	}
}

// ── Parser routes.go ────────────────────────────────────────────

func parseRoutes(path string) ([]route, error) {
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, path, nil, parser.ParseComments)
	if err != nil {
		return nil, err
	}

	var routes []route

	for _, decl := range file.Decls {
		fn, ok := decl.(*ast.FuncDecl)
		if !ok || fn.Name.Name != "RegisterRoutes" || fn.Body == nil {
			continue
		}
		scopes := map[string]*group{
			// `r` adalah gin.Engine; prefix root kosong.
			"r": {prefix: ""},
		}
		walkStmts(fn.Body.List, scopes, &routes)
	}

	return routes, nil
}

func walkStmts(stmts []ast.Stmt, scopes map[string]*group, routes *[]route) {
	for _, stmt := range stmts {
		switch s := stmt.(type) {
		case *ast.AssignStmt:
			handleAssign(s, scopes)
		case *ast.ExprStmt:
			handleExpr(s, scopes, routes)
		case *ast.BlockStmt:
			walkStmts(s.List, scopes, routes)
		case *ast.IfStmt:
			if s.Body != nil {
				walkStmts(s.Body.List, scopes, routes)
			}
		}
	}
}

func handleAssign(s *ast.AssignStmt, scopes map[string]*group) {
	if len(s.Lhs) != 1 || len(s.Rhs) != 1 {
		return
	}
	lhs, ok := s.Lhs[0].(*ast.Ident)
	if !ok {
		return
	}
	call, ok := s.Rhs[0].(*ast.CallExpr)
	if !ok {
		return
	}
	sel, ok := call.Fun.(*ast.SelectorExpr)
	if !ok || sel.Sel.Name != "Group" {
		return
	}
	base := groupPrefix(sel.X, scopes)
	path := ""
	if len(call.Args) > 0 {
		path = exprString(call.Args[0])
	}
	scopes[lhs.Name] = &group{prefix: joinPath(base, path)}
}

func handleExpr(s *ast.ExprStmt, scopes map[string]*group, routes *[]route) {
	call, ok := s.X.(*ast.CallExpr)
	if !ok {
		return
	}
	sel, ok := call.Fun.(*ast.SelectorExpr)
	if !ok {
		return
	}
	ident, ok := sel.X.(*ast.Ident)
	if !ok {
		return
	}
	g := scopes[ident.Name]
	if g == nil {
		g = &group{}
	}

	switch sel.Sel.Name {
	case "Use":
		if roles := extractRoles(call); len(roles) > 0 {
			g.roles = roles
		}
	case "GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS":
		if len(call.Args) == 0 {
			return
		}
		path := joinPath(g.prefix, exprString(call.Args[0]))
		roles := g.roles
		if inline := extractRoles(call); len(inline) > 0 {
			roles = inline
		}
		*routes = append(*routes, route{
			Method:  sel.Sel.Name,
			Path:    path,
			Handler: extractHandler(call),
			Roles:   roles,
			Action:  extractAction(call),
		})
	}
}

func groupPrefix(e ast.Expr, scopes map[string]*group) string {
	if id, ok := e.(*ast.Ident); ok {
		if g := scopes[id.Name]; g != nil {
			return g.prefix
		}
	}
	return ""
}

func exprString(e ast.Expr) string {
	lit, ok := e.(*ast.BasicLit)
	if !ok || lit.Kind != token.STRING {
		return ""
	}
	s, err := strconv.Unquote(lit.Value)
	if err != nil {
		return ""
	}
	return s
}

func joinPath(base, path string) string {
	if path == "" {
		if base == "" {
			return "/"
		}
		return base
	}
	if base == "" {
		return path
	}
	return strings.TrimRight(base, "/") + "/" + strings.TrimLeft(path, "/")
}

func extractRoles(call *ast.CallExpr) []string {
	for _, arg := range call.Args {
		ce, ok := arg.(*ast.CallExpr)
		if !ok {
			continue
		}
		sel, ok := ce.Fun.(*ast.SelectorExpr)
		if !ok || sel.Sel.Name != "RoleMiddleware" {
			continue
		}
		var roles []string
		for _, a := range ce.Args {
			if r := roleFromExpr(a); r != "" {
				roles = append(roles, r)
			}
		}
		return roles
	}
	return nil
}

func roleFromExpr(e ast.Expr) string {
	switch v := e.(type) {
	case *ast.SelectorExpr:
		if r, ok := roleMap[v.Sel.Name]; ok {
			return r
		}
		return v.Sel.Name
	case *ast.BasicLit:
		return exprString(v)
	}
	return ""
}

func extractHandler(call *ast.CallExpr) string {
	for _, arg := range call.Args {
		sel, ok := arg.(*ast.SelectorExpr)
		if !ok {
			continue
		}
		id, ok := sel.X.(*ast.Ident)
		if ok && id.Name == "controllers" {
			return sel.Sel.Name
		}
	}
	return ""
}

func extractAction(call *ast.CallExpr) string {
	for _, arg := range call.Args {
		ce, ok := arg.(*ast.CallExpr)
		if !ok {
			continue
		}
		sel, ok := ce.Fun.(*ast.SelectorExpr)
		if !ok || sel.Sel.Name != "ActivityLogger" {
			continue
		}
		if len(ce.Args) > 0 {
			return exprString(ce.Args[0])
		}
	}
	return ""
}

// ── Generator RBAC ─────────────────────────────────────────────

func generateRBAC(routes []route) string {
	var b strings.Builder
	b.WriteString("# RBAC — Matriks Akses per Endpoint\n\n")
	b.WriteString("> **DOKUMEN GENERATED.** Jangan diedit manual.\n")
	b.WriteString("> Sumber: `backend/app/routes/routes.go`. Regenerate dengan `cd backend && make docs`.\n\n")
	b.WriteString("Dokumen ini merangkum role yang diizinkan untuk setiap endpoint. ")
	b.WriteString("Semua endpoint berada di bawah prefix `/api/v1`.\n\n")

	b.WriteString("## Legenda\n\n")
	b.WriteString("| Simbol | Arti |\n| --- | --- |\n")
	b.WriteString("| `Publik` | Tidak perlu token |\n")
	b.WriteString("| `Semua login` | Butuh token, tanpa batasan role |\n")
	b.WriteString("| Nama role | Hanya role tersebut yang diizinkan |\n\n")

	b.WriteString("Role yang tersedia: `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua`.\n\n")
	b.WriteString("> Catatan: `guru` dan `wali_kelas` adalah role terpisah, tetapi banyak endpoint mengizinkan keduanya.\n\n")

	b.WriteString("## Ringkasan per Modul\n\n")
	grouped := groupByResource(routes)
	resources := sortedKeys(grouped)
	b.WriteString("| Modul | Jumlah endpoint |\n| --- | --- |\n")
	for _, res := range resources {
		fmt.Fprintf(&b, "| `%s` | %d |\n", res, len(grouped[res]))
	}
	b.WriteString("\n")

	for _, res := range resources {
		fmt.Fprintf(&b, "## %s\n\n", res)
		b.WriteString("| Method | Path | Role | Handler |\n")
		b.WriteString("| --- | --- | --- | --- |\n")
		for _, r := range grouped[res] {
			fmt.Fprintf(&b, "| `%s` | `%s` | %s | `%s` |\n",
				r.Method, r.Path, rolesLabel(r), r.Handler)
		}
		b.WriteString("\n")
	}

	return b.String()
}

func rolesLabel(r route) string {
	if r.Path == "/api/v1/health" || (r.Path == "/api/v1/auth/login" && r.Method == "POST") {
		return "`Publik`"
	}
	if len(r.Roles) == 0 {
		return "`Semua login`"
	}
	parts := make([]string, len(r.Roles))
	for i, role := range r.Roles {
		parts[i] = "`" + role + "`"
	}
	return strings.Join(parts, ", ")
}

func groupByResource(routes []route) map[string][]route {
	out := map[string][]route{}
	for _, r := range routes {
		out[resourceOf(r.Path)] = append(out[resourceOf(r.Path)], r)
	}
	return out
}

func resourceOf(path string) string {
	p := strings.TrimPrefix(path, "/api/v1")
	p = strings.Trim(p, "/")
	if p == "" {
		return "root"
	}
	return strings.Split(p, "/")[0]
}

func sortedKeys[T any](m map[string]T) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

// ── Generator API Reference ────────────────────────────────────

func generateAPIReference(routes []route) string {
	var b strings.Builder
	b.WriteString("# API Reference\n\n")
	b.WriteString("> **DOKUMEN GENERATED.** Jangan diedit manual.\n")
	b.WriteString("> Sumber: `backend/app/routes/routes.go`. Regenerate dengan `cd backend && make docs`.\n\n")
	b.WriteString("Base URL: `/api/v1`. Semua response memakai envelope JSON (lihat [`API.md`](./API.md)).\n\n")
	b.WriteString("Kolom **Auth** berisi `Publik` (tanpa token), `Semua login` (token tanpa batasan role), ")
	b.WriteString("atau daftar role yang diizinkan. Kolom **Audit** berisi aksi `ActivityLogger` bila ada.\n\n")

	b.WriteString("## Daftar Endpoint\n\n")
	b.WriteString("| Method | Path | Auth | Handler | Audit |\n")
	b.WriteString("| --- | --- | --- | --- | --- |\n")
	for _, r := range routes {
		auth := rolesLabel(r)
		audit := "—"
		if r.Action != "" {
			audit = "`" + r.Action + "`"
		}
		fmt.Fprintf(&b, "| `%s` | `%s` | %s | `%s` | %s |\n",
			r.Method, r.Path, auth, r.Handler, audit)
	}
	b.WriteString("\n")

	b.WriteString("## Endpoint per Method\n\n")
	byMethod := map[string]int{}
	for _, r := range routes {
		byMethod[r.Method]++
	}
	b.WriteString("| Method | Jumlah |\n| --- | --- |\n")
	for _, m := range []string{"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"} {
		if byMethod[m] > 0 {
			fmt.Fprintf(&b, "| `%s` | %d |\n", m, byMethod[m])
		}
	}
	b.WriteString("\n")

	return b.String()
}

// ── Generator Data Model ───────────────────────────────────────

type modelEntry struct {
	Name  string
	Value interface{}
}

func modelList() []modelEntry {
	// Urutan mengikuti backend/config/migrate.go.
	return []modelEntry{
		{"Role", &models.Role{}},
		{"User", &models.User{}},
		{"ActivityLog", &models.ActivityLog{}},
		{"Notification", &models.Notification{}},
		{"Guru", &models.Guru{}},
		{"Siswa", &models.Siswa{}},
		{"OrangTua", &models.OrangTua{}},
		{"OrangTuaSiswa", &models.OrangTuaSiswa{}},
		{"TahunAjaran", &models.TahunAjaran{}},
		{"Semester", &models.Semester{}},
		{"Jurusan", &models.Jurusan{}},
		{"Kelas", &models.Kelas{}},
		{"MataPelajaran", &models.MataPelajaran{}},
		{"Jadwal", &models.Jadwal{}},
		{"Absensi", &models.Absensi{}},
		{"Nilai", &models.Nilai{}},
		{"Rapor", &models.Rapor{}},
		{"Pertemuan", &models.Pertemuan{}},
		{"Kehadiran", &models.Kehadiran{}},
		{"Materi", &models.Materi{}},
		{"Quiz", &models.Quiz{}},
		{"QuizSoal", &models.QuizSoal{}},
		{"QuizJawaban", &models.QuizJawaban{}},
		{"Tugas", &models.Tugas{}},
		{"Pengumpulan", &models.Pengumpulan{}},
	}
}

func generateDataModel() string {
	entries := modelList()

	// Peta tipe struct → nama model untuk mendeteksi relasi.
	typeOfModel := map[reflect.Type]string{}
	for _, e := range entries {
		typeOfModel[reflect.TypeOf(e.Value).Elem()] = e.Name
	}

	var b strings.Builder
	b.WriteString("# Data Model\n\n")
	b.WriteString("> **DOKUMEN GENERATED.** Jangan diedit manual.\n")
	b.WriteString("> Sumber: `backend/app/models/` dan `backend/config/migrate.go`. Regenerate dengan `cd backend && make docs`.\n\n")
	b.WriteString("Skema dibuat otomatis lewat GORM `AutoMigrate`. Tidak ada file migration SQL dan tidak ada rollback otomatis. ")
	b.WriteString("Semua tabel memakai nama plural snake_case kecuali yang meng-override `TableName()`.\n\n")
	b.WriteString("## Daftar Tabel\n\n| Model | Tabel | Jumlah kolom | Soft delete |\n| --- | --- | --- | --- |\n")
	for _, e := range entries {
		sch, err := safeParseSchema(e.Value)
		table := snakeCase(e.Name)
		if err == nil && sch.Table != "" {
			table = sch.Table
		}
		cols := countColumns(e.Value, typeOfModel)
		soft := "tidak"
		if hasSoftDelete(e.Value) {
			soft = "ya"
		}
		fmt.Fprintf(&b, "| `%s` | `%s` | %d | %s |\n", e.Name, table, cols, soft)
	}
	b.WriteString("\n")

	b.WriteString("## Detail Model\n\n")
	for _, e := range entries {
		sch, err := safeParseSchema(e.Value)
		table := snakeCase(e.Name)
		if err == nil && sch.Table != "" {
			table = sch.Table
		}
		fmt.Fprintf(&b, "### %s (`%s`)\n\n", e.Name, table)
		b.WriteString("| Kolom | Tipe Go | Atribut | JSON |\n")
		b.WriteString("| --- | --- | --- | --- |\n")
		writeColumns(&b, e.Value, typeOfModel)
		b.WriteString("\n")

		if err == nil {
			rels := relationLines(sch)
			if len(rels) > 0 {
				b.WriteString("**Relasi:**\n\n")
				b.WriteString("| Field | Jenis | Tabel tujuan |\n| --- | --- | --- |\n")
				for _, line := range rels {
					b.WriteString(line)
				}
				b.WriteString("\n")
			}
		}
	}

	b.WriteString("## ERD Ringkas\n\n")
	b.WriteString("```mermaid\nerDiagram\n")
	b.WriteString("    ROLE ||--o{ USER : memiliki\n")
	b.WriteString("    USER ||--o| GURU : profil\n")
	b.WriteString("    USER ||--o| SISWA : profil\n")
	b.WriteString("    USER ||--o| ORANG_TUA : profil\n")
	b.WriteString("    TAHUN_AJARAN ||--o{ SEMESTER : punya\n")
	b.WriteString("    JURUSAN ||--o{ KELAS : punya\n")
	b.WriteString("    TAHUN_AJARAN ||--o{ KELAS : punya\n")
	b.WriteString("    GURU ||--o{ KELAS : wali_kelas\n")
	b.WriteString("    KELAS ||--o{ SISWA : berisi\n")
	b.WriteString("    ORANG_TUA ||--o{ ORANG_TUA_SISWA : punya\n")
	b.WriteString("    SISWA ||--o{ ORANG_TUA_SISWA : punya\n")
	b.WriteString("    KELAS ||--o{ JADWAL : punya\n")
	b.WriteString("    GURU ||--o{ JADWAL : mengajar\n")
	b.WriteString("    MATA_PELAJARAN ||--o{ JADWAL : diajarkan\n")
	b.WriteString("    SEMESTER ||--o{ JADWAL : berlaku\n")
	b.WriteString("    JADWAL ||--o{ ABSENSI : punya\n")
	b.WriteString("    SISWA ||--o{ ABSENSI : punya\n")
	b.WriteString("    SISWA ||--o{ NILAI : punya\n")
	b.WriteString("    MATA_PELAJARAN ||--o{ NILAI : dinilai\n")
	b.WriteString("    SEMESTER ||--o{ NILAI : berlaku\n")
	b.WriteString("    SISWA ||--o{ RAPOR : punya\n")
	b.WriteString("    SEMESTER ||--o{ RAPOR : berlaku\n")
	b.WriteString("    JADWAL ||--o{ PERTEMUAN : punya\n")
	b.WriteString("    PERTEMUAN ||--o{ KEHADIRAN : punya\n")
	b.WriteString("    PERTEMUAN ||--o{ MATERI : punya\n")
	b.WriteString("    PERTEMUAN ||--o{ QUIZ : punya\n")
	b.WriteString("    QUIZ ||--o{ QUIZ_SOAL : punya\n")
	b.WriteString("    QUIZ ||--o{ QUIZ_JAWABAN : punya\n")
	b.WriteString("    SISWA ||--o{ QUIZ_JAWABAN : mengerjakan\n")
	b.WriteString("    PERTEMUAN ||--o{ TUGAS : punya\n")
	b.WriteString("    TUGAS ||--o{ PENGUMPULAN : punya\n")
	b.WriteString("    SISWA ||--o{ PENGUMPULAN : mengumpulkan\n")
	b.WriteString("    USER ||--o{ NOTIFICATION : menerima\n")
	b.WriteString("    USER ||--o{ ACTIVITY_LOG : melakukan\n")
	b.WriteString("```\n\n")

	b.WriteString("## Catatan\n\n")
	b.WriteString("- Soft delete (`gorm.DeletedAt`) hanya ada di `User`, `Guru`, `Siswa`, dan `Notification`.\n")
	b.WriteString("- Karena email/NISN/NIP memakai unique index, data yang sudah soft-delete masih menempati nilai unik.\n")
	b.WriteString("- Tidak ada foreign key constraint eksplisit; relasi ditegakkan di level aplikasi.\n")
	b.WriteString("- Tabel `notifications` meng-override `TableName()`.\n")

	return b.String()
}

func safeParseSchema(v interface{}) (*schema.Schema, error) {
	var cache sync.Map
	return schema.Parse(v, &cache, schema.NamingStrategy{})
}

func writeColumns(b *strings.Builder, v interface{}, typeOfModel map[reflect.Type]string) {
	t := reflect.TypeOf(v).Elem()
	for i := 0; i < t.NumField(); i++ {
		f := t.Field(i)
		if !f.IsExported() {
			continue
		}
		if baseType(f.Type, typeOfModel) != "" {
			continue // relasi ditampilkan terpisah
		}
		gormTag := f.Tag.Get("gorm")
		jsonTag := f.Tag.Get("json")
		if jsonTag == "" {
			jsonTag = "-"
		}
		if idx := strings.Index(jsonTag, ","); idx >= 0 {
			jsonTag = jsonTag[:idx]
		}
		if jsonTag == "" {
			jsonTag = "-"
		}
		fmt.Fprintf(b, "| `%s` | `%s` | %s | `%s` |\n",
			snakeCase(f.Name), f.Type.String(), gormAttributes(gormTag), jsonTag)
	}
}

func baseType(t reflect.Type, typeOfModel map[reflect.Type]string) string {
	for t.Kind() == reflect.Ptr || t.Kind() == reflect.Slice || t.Kind() == reflect.Array {
		t = t.Elem()
	}
	if t.Kind() != reflect.Struct {
		return ""
	}
	if t == reflect.TypeOf(time.Time{}) {
		return ""
	}
	if name, ok := typeOfModel[t]; ok {
		return name
	}
	return ""
}

func gormAttributes(tag string) string {
	if tag == "" {
		return "—"
	}
	var attrs []string
	for _, part := range strings.Split(tag, ";") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		lower := strings.ToLower(part)
		switch {
		case lower == "primarykey" || strings.HasPrefix(lower, "primarykey"):
			attrs = append(attrs, "PK")
		case lower == "autoincrement":
			attrs = append(attrs, "auto")
		case lower == "uniqueindex" || strings.HasPrefix(lower, "uniqueindex:"):
			attrs = append(attrs, "UNIQUE")
		case lower == "index" || strings.HasPrefix(lower, "index:"):
			attrs = append(attrs, "INDEX")
		case lower == "not null":
			attrs = append(attrs, "NOT NULL")
		case strings.HasPrefix(lower, "type:"):
			attrs = append(attrs, strings.TrimPrefix(part, "type:"))
		case strings.HasPrefix(lower, "default:"):
			attrs = append(attrs, "default="+strings.TrimPrefix(part, "default:"))
		}
	}
	if len(attrs) == 0 {
		return "—"
	}
	return strings.Join(attrs, ", ")
}

func relationLines(sch *schema.Schema) []string {
	var lines []string
	names := make([]string, 0, len(sch.Relationships.Relations))
	for name := range sch.Relationships.Relations {
		if strings.HasPrefix(name, "_") {
			continue // relasi invers duplikat dari GORM
		}
		names = append(names, name)
	}
	sort.Strings(names)
	for _, name := range names {
		rel := sch.Relationships.Relations[name]
		target := "?"
		if rel.FieldSchema != nil && rel.FieldSchema.Table != "" {
			target = rel.FieldSchema.Table
		}
		lines = append(lines, fmt.Sprintf("| `%s` | %s | `%s` |\n", name, relTypeName(rel.Type), target))
	}
	return lines
}

func relTypeName(t schema.RelationshipType) string {
	switch t {
	case schema.HasOne:
		return "has one"
	case schema.BelongsTo:
		return "belongs to"
	case schema.HasMany:
		return "has many"
	case schema.Many2Many:
		return "many to many"
	default:
		return "lainnya"
	}
}

func countColumns(v interface{}, typeOfModel map[reflect.Type]string) int {
	t := reflect.TypeOf(v).Elem()
	n := 0
	for i := 0; i < t.NumField(); i++ {
		f := t.Field(i)
		if !f.IsExported() {
			continue
		}
		if baseType(f.Type, typeOfModel) != "" {
			continue // field relasi bukan kolom
		}
		n++
	}
	return n
}

func hasSoftDelete(v interface{}) bool {
	t := reflect.TypeOf(v).Elem()
	for i := 0; i < t.NumField(); i++ {
		if t.Field(i).Type == reflect.TypeOf(models.User{}.DeletedAt) {
			return true
		}
	}
	return false
}

// snakeCase mengubah PascalCase menjadi snake_case, termasuk akronim.
// Contoh: "UserID" → "user_id", "NISN" → "nisn", "MataPelajaranID" → "mata_pelajaran_id".
func snakeCase(s string) string {
	runes := []rune(s)
	var out []rune
	for i, r := range runes {
		if unicode.IsUpper(r) {
			if i > 0 {
				prev := runes[i-1]
				nextLower := i+1 < len(runes) && unicode.IsLower(runes[i+1])
				if unicode.IsLower(prev) || unicode.IsDigit(prev) || (unicode.IsUpper(prev) && nextLower) {
					out = append(out, '_')
				}
			}
			out = append(out, unicode.ToLower(r))
			continue
		}
		out = append(out, r)
	}
	return string(out)
}
