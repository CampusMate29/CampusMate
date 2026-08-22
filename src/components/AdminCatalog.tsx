import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Edit3, FileText, Plus, Save, Trash2, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge, Button, Card, Input } from "@/components/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type {
  Branch,
  Category,
  Resource,
  ResourceFile,
  Semester,
  Service,
  Subject,
} from "@/lib/types";
import { formatCurrency } from "@/lib/constants";
import { sanitizeStorageFileName } from "@/lib/storage-paths";

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

type CatalogTab = "services" | "resources" | "curriculum";

type ServiceForm = {
  id?: string;
  category_id: string;
  name: string;
  slug: string;
  description: string;
  base_price: string;
  sort_order: string;
  is_active: boolean;
  pricing_mode: "flat" | "per_page";
  per_page_rate: string;
  advance_percent: string;
};

type ResourceForm = {
  id?: string;
  subject_id: string;
  title: string;
  slug: string;
  description: string;
  type: string;
  visibility: "free" | "paid";
  price: string;
  is_published: boolean;
};

// Semesters and subjects are the same catalog hierarchy the resource form
// above reads from (semesters -> subjects -> resources). Managing them here
// means the Semester 1-8 list is data admins can edit, not something baked
// into the UI.
type SemesterForm = {
  id?: string;
  branch_id: string;
  name: string;
  slug: string;
  sort_order: string;
};

type SubjectForm = {
  id?: string;
  semester_id: string;
  name: string;
  slug: string;
  code: string;
  description: string;
};

const emptyService = (categoryId: string): ServiceForm => ({
  category_id: categoryId,
  name: "",
  slug: "",
  description: "",
  base_price: "",
  sort_order: "0",
  is_active: true,
  pricing_mode: "flat",
  per_page_rate: "",
  advance_percent: "40",
});

const emptyResource = (subjectId: string): ResourceForm => ({
  subject_id: subjectId,
  title: "",
  slug: "",
  description: "",
  type: "Notes",
  visibility: "free",
  price: "0",
  is_published: true,
});

const emptySemester = (branchId: string, nextSortOrder: number): SemesterForm => ({
  branch_id: branchId,
  name: "",
  slug: "",
  sort_order: String(nextSortOrder),
});

const emptySubject = (semesterId: string): SubjectForm => ({
  semester_id: semesterId,
  name: "",
  slug: "",
  code: "",
  description: "",
});

export function AdminCatalog() {
  const [tab, setTab] = useState<CatalogTab>("services");
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [resourceSemesterFilter, setResourceSemesterFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [serviceForm, setServiceForm] = useState<ServiceForm | null>(null);
  const [resourceForm, setResourceForm] = useState<ResourceForm | null>(null);
  const [semesterForm, setSemesterForm] = useState<SemesterForm | null>(null);
  const [subjectForm, setSubjectForm] = useState<SubjectForm | null>(null);
  const [resourceFiles, setResourceFiles] = useState<ResourceFile[]>([]);
  const [resourceFilesLoading, setResourceFilesLoading] = useState(false);
  const [resourceUploading, setResourceUploading] = useState(false);
  // A single shared confirm dialog for every destructive delete in this
  // panel, instead of the browser's native window.confirm — which looks
  // out of place against the rest of the UI and can't be styled or
  // dark-mode aware.
  const [pendingDelete, setPendingDelete] = useState<{
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);

    try {
      const [
        categoryResult,
        serviceResult,
        resourceResult,
        subjectResult,
        semesterResult,
        branchResult,
      ] = await Promise.all([
        supabase.from("categories").select("*").order("sort_order"),
        supabase.from("services").select("*").order("sort_order").order("name"),
        supabase.from("resources").select("*").order("created_at", { ascending: false }),
        supabase.from("subjects").select("*").order("name"),
        supabase.from("semesters").select("*").order("sort_order"),
        supabase.from("branches").select("*").order("name"),
      ]);

      const firstError =
        categoryResult.error ??
        serviceResult.error ??
        resourceResult.error ??
        subjectResult.error ??
        semesterResult.error ??
        branchResult.error;
      if (firstError) throw firstError;

      setCategories((categoryResult.data as Category[] | null) ?? []);
      setServices((serviceResult.data as Service[] | null) ?? []);
      setResources((resourceResult.data as Resource[] | null) ?? []);
      setSubjects((subjectResult.data as Subject[] | null) ?? []);
      setSemesters((semesterResult.data as Semester[] | null) ?? []);
      setBranches((branchResult.data as Branch[] | null) ?? []);
    } catch (loadException) {
      // A rejected promise here (network drop, timeout) previously left the
      // page stuck on its skeleton forever with no way to recover short of
      // a manual refresh.
      setError(
        loadException instanceof Error
          ? loadException.message
          : "Could not load the catalog. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const [resourceFilesError, setResourceFilesError] = useState(false);

  const loadResourceFiles = async (resourceId: string) => {
    setResourceFilesLoading(true);
    setResourceFilesError(false);
    try {
      const { data, error: fetchError } = await supabase
        .from("resource_files")
        .select("*")
        .eq("resource_id", resourceId)
        .order("created_at", { ascending: false });
      if (fetchError) throw fetchError;
      setResourceFiles((data as ResourceFile[] | null) ?? []);
    } catch {
      setResourceFilesError(true);
    } finally {
      setResourceFilesLoading(false);
    }
  };

  useEffect(() => {
    if (resourceForm?.id) {
      void loadResourceFiles(resourceForm.id);
    } else {
      setResourceFiles([]);
    }
  }, [resourceForm?.id]);

  const uploadResourceFiles = async (resourceId: string, files: File[]) => {
    setResourceUploading(true);
    setError(null);

    for (const file of files) {
      const path = `${resourceId}/${crypto.randomUUID()}-${sanitizeStorageFileName(file.name)}`;
      const upload = await supabase.storage.from("resource-files").upload(path, file);
      if (upload.error) {
        setError(upload.error.message);
        continue;
      }
      const { error: insertError } = await supabase.from("resource_files").insert({
        resource_id: resourceId,
        file_name: file.name,
        storage_path: path,
        file_size: file.size,
        mime_type: file.type || "application/octet-stream",
      });
      if (insertError) setError(insertError.message);
    }

    await loadResourceFiles(resourceId);
    setResourceUploading(false);
  };

  const removeResourceFile = async (file: ResourceFile) => {
    setError(null);
    const { error: storageError } = await supabase.storage
      .from("resource-files")
      .remove([file.storage_path]);
    if (storageError) {
      setError(storageError.message);
      return;
    }
    const { error: deleteError } = await supabase.from("resource_files").delete().eq("id", file.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    await loadResourceFiles(file.resource_id);
  };

  const categoryName = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );
  const subjectName = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject.name])),
    [subjects],
  );
  const subjectSemesterId = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject.semester_id])),
    [subjects],
  );
  const semesterName = useMemo(
    () => new Map(semesters.map((semester) => [semester.id, semester.name])),
    [semesters],
  );
  const filteredResources = useMemo(() => {
    if (resourceSemesterFilter === "all") return resources;
    return resources.filter(
      (resource) => subjectSemesterId.get(resource.subject_id) === resourceSemesterFilter,
    );
  }, [resources, resourceSemesterFilter, subjectSemesterId]);

  const saveService = async () => {
    if (!serviceForm?.name.trim() || !serviceForm.category_id) {
      setError("Service name and category are required.");
      return;
    }
    if (
      serviceForm.pricing_mode === "per_page" &&
      (!serviceForm.per_page_rate.trim() || Number(serviceForm.per_page_rate) <= 0)
    ) {
      setError("Enter a per-page rate greater than 0.");
      return;
    }
    const advancePercent = Number(serviceForm.advance_percent);
    if (!Number.isFinite(advancePercent) || advancePercent <= 0 || advancePercent > 100) {
      setError("Advance percentage must be between 1 and 100.");
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      category_id: serviceForm.category_id,
      name: serviceForm.name.trim(),
      slug: serviceForm.slug.trim() || slugify(serviceForm.name),
      description: serviceForm.description.trim() || null,
      base_price: Number(serviceForm.base_price) || 0,
      sort_order: Number(serviceForm.sort_order) || 0,
      is_active: serviceForm.is_active,
      pricing_mode: serviceForm.pricing_mode,
      per_page_rate:
        serviceForm.pricing_mode === "per_page" ? Number(serviceForm.per_page_rate) : null,
      advance_percent: advancePercent,
    };

    const result = serviceForm.id
      ? await supabase.from("services").update(payload).eq("id", serviceForm.id).select().single()
      : await supabase.from("services").insert(payload).select().single();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setNotice(serviceForm.id ? "Service updated." : "Service created.");
    setServiceForm(null);
    setSaving(false);
    await load();
  };

  const deleteService = async (service: Service) => {
    setError(null);
    const { error: deleteError } = await supabase.from("services").delete().eq("id", service.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setNotice("Service deleted.");
    await load();
  };

  const saveResource = async () => {
    if (!resourceForm?.title.trim() || !resourceForm.subject_id) {
      setError("Resource title and subject are required.");
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      subject_id: resourceForm.subject_id,
      title: resourceForm.title.trim(),
      slug: resourceForm.slug.trim() || slugify(resourceForm.title),
      description: resourceForm.description.trim() || null,
      type: resourceForm.type.trim() || "Notes",
      visibility: resourceForm.visibility,
      price: Number(resourceForm.price) || 0,
      is_published: resourceForm.is_published,
    };

    const result = resourceForm.id
      ? await supabase.from("resources").update(payload).eq("id", resourceForm.id).select().single()
      : await supabase.from("resources").insert(payload).select().single();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setNotice(resourceForm.id ? "Resource updated." : "Resource created. Add files below.");
    setResourceForm({ ...resourceForm, id: (result.data as Resource).id });
    setSaving(false);
    await load();
  };

  const deleteResource = async (resource: Resource) => {
    setError(null);
    const { error: deleteError } = await supabase.from("resources").delete().eq("id", resource.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setNotice("Resource deleted.");
    await load();
  };

  const saveSemester = async () => {
    if (!semesterForm?.name.trim() || !semesterForm.branch_id) {
      setError("Semester name and branch are required.");
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      branch_id: semesterForm.branch_id,
      name: semesterForm.name.trim(),
      slug: semesterForm.slug.trim() || slugify(semesterForm.name),
      sort_order: Number(semesterForm.sort_order) || 0,
    };

    const result = semesterForm.id
      ? await supabase.from("semesters").update(payload).eq("id", semesterForm.id).select().single()
      : await supabase.from("semesters").insert(payload).select().single();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setNotice(semesterForm.id ? "Semester updated." : "Semester created.");
    setSemesterForm(null);
    setSaving(false);
    await load();
  };

  const deleteSemester = async (semester: Semester) => {
    setError(null);
    const { error: deleteError } = await supabase.from("semesters").delete().eq("id", semester.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setNotice("Semester deleted.");
    await load();
  };

  const saveSubject = async () => {
    if (!subjectForm?.name.trim() || !subjectForm.semester_id) {
      setError("Subject name and semester are required.");
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      semester_id: subjectForm.semester_id,
      name: subjectForm.name.trim(),
      slug: subjectForm.slug.trim() || slugify(subjectForm.name),
      code: subjectForm.code.trim() || null,
      description: subjectForm.description.trim() || null,
    };

    const result = subjectForm.id
      ? await supabase.from("subjects").update(payload).eq("id", subjectForm.id).select().single()
      : await supabase.from("subjects").insert(payload).select().single();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setNotice(subjectForm.id ? "Subject updated." : "Subject created.");
    setSubjectForm(null);
    setSaving(false);
    await load();
  };

  const deleteSubject = async (subject: Subject) => {
    setError(null);
    const { error: deleteError } = await supabase.from("subjects").delete().eq("id", subject.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setNotice("Subject deleted.");
    await load();
  };

  // Opens the shared confirm dialog and runs `action` only if the admin
  // confirms. Keeps the delete functions above free of confirmation logic
  // and gives every destructive action the same on-brand dialog and a
  // disabled/loading state while the delete is in flight.
  const requestDelete = (title: string, description: string, action: () => Promise<void>) => {
    setPendingDelete({
      title,
      description,
      onConfirm: () => {
        setDeleteBusy(true);
        void action().finally(() => {
          setDeleteBusy(false);
          setPendingDelete(null);
        });
      },
    });
  };

  const branchName = useMemo(
    () => new Map(branches.map((branch) => [branch.id, branch.name])),
    [branches],
  );
  const subjectsBySemester = useMemo(() => {
    const map = new Map<string, Subject[]>();
    for (const subject of subjects) {
      const list = map.get(subject.semester_id) ?? [];
      list.push(subject);
      map.set(subject.semester_id, list);
    }
    return map;
  }, [subjects]);

  return (
    <>
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-5 border-b border-hairline px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="eyebrow">Catalog management</p>
          <h2 className="display-md mt-3 text-2xl">Manage what students can request.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Create, edit, publish, deactivate or remove services and academic resources without
            leaving the admin workspace.
          </p>
        </div>
        <div className="flex rounded-full border border-hairline bg-surface p-1">
          <button
            onClick={() => setTab("services")}
            className={`rounded-full px-4 py-2 text-xs transition-colors ${tab === "services" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
          >
            Services
          </button>
          <button
            onClick={() => setTab("resources")}
            className={`rounded-full px-4 py-2 text-xs transition-colors ${tab === "resources" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
          >
            Resources
          </button>
          <button
            onClick={() => setTab("curriculum")}
            className={`rounded-full px-4 py-2 text-xs transition-colors ${tab === "curriculum" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
          >
            Semesters &amp; Subjects
          </button>
        </div>
      </div>

      {(error || notice) && (
        <div className="border-b border-hairline px-6 py-4 sm:px-8">
          {error && (
            <p className="flex flex-wrap items-center justify-between gap-3 text-sm text-destructive">
              <span>{error}</span>
              <button type="button" onClick={() => void load()} className="shrink-0 underline">
                Retry
              </button>
            </p>
          )}
          {notice && !error && (
            <p className="inline-flex items-center gap-2 text-sm text-success">
              <Check className="h-4 w-4" />
              {notice}
            </p>
          )}
        </div>
      )}

      <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0">
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-20 animate-pulse rounded-2xl bg-muted" />
              ))}
            </div>
          ) : tab === "services" ? (
            <div className="divide-y divide-border rounded-2xl border border-hairline">
              {services.map((service) => (
                <div
                  key={service.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-medium">{service.name}</h3>
                      <Badge tone={service.is_active ? "outline" : "solid"}>
                        {service.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {categoryName.get(service.category_id) ?? "Uncategorised"}
                    </p>
                    {service.description && (
                      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                        {service.description}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm font-medium">
                        {service.pricing_mode === "per_page"
                          ? `${formatCurrency(service.per_page_rate ?? 0)}/page`
                          : formatCurrency(service.base_price)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {service.advance_percent}% advance
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        setServiceForm({
                          id: service.id,
                          category_id: service.category_id,
                          name: service.name,
                          slug: service.slug,
                          description: service.description ?? "",
                          base_price: String(service.base_price),
                          sort_order: String(service.sort_order),
                          is_active: service.is_active,
                          pricing_mode: service.pricing_mode,
                          per_page_rate:
                            service.per_page_rate != null ? String(service.per_page_rate) : "",
                          advance_percent: String(service.advance_percent),
                        })
                      }
                      className="rounded-full border border-hairline p-2 transition-colors hover:bg-muted"
                      aria-label={`Edit ${service.name}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() =>
                        requestDelete(
                          `Delete "${service.name}"?`,
                          "If requests already use this service, deletion will be blocked — deactivate it instead.",
                          () => deleteService(service),
                        )
                      }
                      className="rounded-full border border-hairline p-2 text-destructive transition-colors hover:bg-destructive/10"
                      aria-label={`Delete ${service.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              {services.length === 0 && (
                <div className="p-10 text-center text-sm text-muted-foreground">
                  No services yet.
                </div>
              )}
            </div>
          ) : tab === "resources" ? (
            <div className="space-y-3">
              {semesters.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setResourceSemesterFilter("all")}
                    className={`shrink-0 rounded-full border px-3.5 py-2 text-[12px] transition-colors ${
                      resourceSemesterFilter === "all"
                        ? "border-foreground bg-foreground text-background"
                        : "border-hairline bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    All semesters
                  </button>
                  {semesters.map((semester) => (
                    <button
                      key={semester.id}
                      onClick={() => setResourceSemesterFilter(semester.id)}
                      className={`shrink-0 rounded-full border px-3.5 py-2 text-[12px] transition-colors ${
                        resourceSemesterFilter === semester.id
                          ? "border-foreground bg-foreground text-background"
                          : "border-hairline bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {semester.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="divide-y divide-border rounded-2xl border border-hairline">
                {filteredResources.map((resource) => (
                  <div
                    key={resource.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-medium">{resource.title}</h3>
                        <Badge tone={resource.is_published ? "outline" : "solid"}>
                          {resource.is_published ? "Published" : "Draft"}
                        </Badge>
                        <Badge>
                          {resource.visibility === "free" ? "Free" : formatCurrency(resource.price)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {semesterName.get(subjectSemesterId.get(resource.subject_id) ?? "") ??
                          "Semester not set"}{" "}
                        · {subjectName.get(resource.subject_id) ?? "Subject not found"} ·{" "}
                        {resource.type}
                      </p>
                      {resource.description && (
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                          {resource.description}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() =>
                          setResourceForm({
                            id: resource.id,
                            subject_id: resource.subject_id,
                            title: resource.title,
                            slug: resource.slug,
                            description: resource.description ?? "",
                            type: resource.type,
                            visibility: resource.visibility,
                            price: String(resource.price),
                            is_published: resource.is_published,
                          })
                        }
                        className="rounded-full border border-hairline p-2 transition-colors hover:bg-muted"
                        aria-label={`Edit ${resource.title}`}
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() =>
                          requestDelete(
                            `Delete "${resource.title}"?`,
                            "This permanently removes the resource and its files.",
                            () => deleteResource(resource),
                          )
                        }
                        className="rounded-full border border-hairline p-2 text-destructive transition-colors hover:bg-destructive/10"
                        aria-label={`Delete ${resource.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
                {filteredResources.length === 0 && (
                  <div className="p-10 text-center text-sm text-muted-foreground">
                    {resources.length === 0
                      ? "No resources yet."
                      : "No resources in this semester yet."}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-2xl border border-hairline">
              {semesters.map((semester) => {
                const semesterSubjects = subjectsBySemester.get(semester.id) ?? [];
                return (
                  <div key={semester.id} className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[15px] font-medium">{semester.name}</h3>
                          <Badge tone="outline">{branchName.get(semester.branch_id) ?? "Branch"}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {semesterSubjects.length} subject{semesterSubjects.length === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          onClick={() =>
                            setSemesterForm({
                              id: semester.id,
                              branch_id: semester.branch_id,
                              name: semester.name,
                              slug: semester.slug,
                              sort_order: String(semester.sort_order),
                            })
                          }
                          className="rounded-full border border-hairline p-2 transition-colors hover:bg-muted"
                          aria-label={`Edit ${semester.name}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() =>
                            requestDelete(
                              `Delete "${semester.name}"?`,
                              "This only works while it has no subjects — remove those first.",
                              () => deleteSemester(semester),
                            )
                          }
                          className="rounded-full border border-hairline p-2 text-destructive transition-colors hover:bg-destructive/10"
                          aria-label={`Delete ${semester.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {semesterSubjects.length === 0 && (
                        <span className="text-xs text-muted-foreground">
                          No subjects yet — add the first one.
                        </span>
                      )}
                      {semesterSubjects.map((subject) => (
                        <span
                          key={subject.id}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-hairline bg-background py-1 pl-3.5 pr-1.5 text-[12px] text-foreground"
                        >
                          <button
                            onClick={() =>
                              setSubjectForm({
                                id: subject.id,
                                semester_id: subject.semester_id,
                                name: subject.name,
                                slug: subject.slug,
                                code: subject.code ?? "",
                                description: subject.description ?? "",
                              })
                            }
                            className="transition-colors hover:underline"
                          >
                            {subject.name}
                            {subject.code ? ` · ${subject.code}` : ""}
                          </button>
                          <button
                            onClick={() =>
                              requestDelete(
                                `Delete "${subject.name}"?`,
                                "This only works while it has no resources — remove those first.",
                                () => deleteSubject(subject),
                              )
                            }
                            className="rounded-full p-1 text-destructive transition-colors hover:bg-destructive/10"
                            aria-label={`Delete ${subject.name}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      <button
                        onClick={() => setSubjectForm(emptySubject(semester.id))}
                        className="shrink-0 inline-flex items-center gap-1 rounded-full border border-dashed border-hairline px-3.5 py-1.5 text-[12px] text-muted-foreground transition-colors hover:bg-muted"
                      >
                        <Plus className="h-3 w-3" /> Add subject
                      </button>
                    </div>
                  </div>
                );
              })}
              {semesters.length === 0 && (
                <div className="p-10 text-center text-sm text-muted-foreground">
                  No semesters yet. Add one to start building the resource library structure.
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          {tab === "services" ? (
            serviceForm ? (
              <CatalogForm
                title={serviceForm.id ? "Edit service" : "New service"}
                onClose={() => setServiceForm(null)}
                onSave={() => void saveService()}
                saving={saving}
              >
                <label className="space-y-2">
                  <span className="text-xs font-medium">Name</span>
                  <Input
                    value={serviceForm.name}
                    onChange={(e) =>
                      setServiceForm({
                        ...serviceForm,
                        name: e.target.value,
                        slug: serviceForm.slug || slugify(e.target.value),
                      })
                    }
                    placeholder="Web Development Project"
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-medium">Category</span>
                  <select
                    value={serviceForm.category_id}
                    onChange={(e) =>
                      setServiceForm({
                        ...serviceForm,
                        category_id: e.target.value,
                      })
                    }
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Select category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-medium">Slug</span>
                  <Input
                    value={serviceForm.slug}
                    onChange={(e) => setServiceForm({ ...serviceForm, slug: e.target.value })}
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-medium">Description</span>
                  <textarea
                    value={serviceForm.description}
                    onChange={(e) =>
                      setServiceForm({
                        ...serviceForm,
                        description: e.target.value,
                      })
                    }
                    className="min-h-24 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-xs font-medium">Base price</span>
                    <Input
                      type="number"
                      min="0"
                      value={serviceForm.base_price}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          base_price: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-2">
                    <span className="text-xs font-medium">Sort order</span>
                    <Input
                      type="number"
                      value={serviceForm.sort_order}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          sort_order: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-xs font-medium">Pricing model</span>
                    <select
                      value={serviceForm.pricing_mode}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          pricing_mode: e.target.value as "flat" | "per_page",
                        })
                      }
                      className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    >
                      <option value="flat">Flat price</option>
                      <option value="per_page">Per page (handwritten/assignment tasks)</option>
                    </select>
                  </label>
                  <label className="space-y-2">
                    <span className="text-xs font-medium">Advance required</span>
                    <div className="relative">
                      <Input
                        type="number"
                        min="1"
                        max="100"
                        value={serviceForm.advance_percent}
                        onChange={(e) =>
                          setServiceForm({
                            ...serviceForm,
                            advance_percent: e.target.value,
                          })
                        }
                        className="pr-9"
                      />
                      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                        %
                      </span>
                    </div>
                  </label>
                </div>
                {serviceForm.pricing_mode === "per_page" && (
                  <label className="space-y-2">
                    <span className="text-xs font-medium">Rate per page (₹)</span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={serviceForm.per_page_rate}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          per_page_rate: e.target.value,
                        })
                      }
                      placeholder="10"
                    />
                    <span className="block text-[11px] leading-5 text-muted-foreground">
                      Students enter a page count on their request and the price is calculated
                      automatically — page count × rate. Base price above is ignored for this
                      service.
                    </span>
                  </label>
                )}
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={serviceForm.is_active}
                    onChange={(e) =>
                      setServiceForm({
                        ...serviceForm,
                        is_active: e.target.checked,
                      })
                    }
                  />{" "}
                  Active and visible to students
                </label>
              </CatalogForm>
            ) : (
              <button
                onClick={() => setServiceForm(emptyService(categories[0]?.id ?? ""))}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--cm-border-strong)] bg-[var(--cm-surface)] px-5 py-6 text-sm font-medium text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-surface)]"
              >
                <Plus className="h-4 w-4" /> Add service
              </button>
            )
          ) : tab === "resources" ? resourceForm ? (
            <CatalogForm
              title={resourceForm.id ? "Edit resource" : "New resource"}
              onClose={() => setResourceForm(null)}
              onSave={() => void saveResource()}
              saving={saving}
            >
              <label className="space-y-2">
                <span className="text-xs font-medium">Title</span>
                <Input
                  value={resourceForm.title}
                  onChange={(e) =>
                    setResourceForm({
                      ...resourceForm,
                      title: e.target.value,
                      slug: resourceForm.slug || slugify(e.target.value),
                    })
                  }
                  placeholder="Data Structures Quick Revision Notes"
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs font-medium">Semester / Subject</span>
                <select
                  value={resourceForm.subject_id}
                  onChange={(e) =>
                    setResourceForm({
                      ...resourceForm,
                      subject_id: e.target.value,
                    })
                  }
                  className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="">Select subject</option>
                  {semesters.map((semester) => {
                    const subjectsInSemester = subjects.filter(
                      (subject) => subject.semester_id === semester.id,
                    );
                    if (subjectsInSemester.length === 0) return null;
                    return (
                      <optgroup key={semester.id} label={semester.name}>
                        {subjectsInSemester.map((subject) => (
                          <option key={subject.id} value={subject.id}>
                            {subject.name}
                            {subject.code ? ` · ${subject.code}` : ""}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                  {/* Subjects without a matching loaded semester (shouldn't
                      normally happen, but keeps them selectable/visible
                      rather than silently disappearing from the list). */}
                  {subjects
                    .filter((subject) => !semesters.some((sem) => sem.id === subject.semester_id))
                    .map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                        {subject.code ? ` · ${subject.code}` : ""}
                      </option>
                    ))}
                </select>
                <p className="text-[11px] leading-5 text-muted-foreground">
                  Resources are organised by subject, which belongs to a semester — students can
                  filter the library by either.
                </p>
              </label>
              <label className="space-y-2">
                <span className="text-xs font-medium">Type</span>
                <Input
                  value={resourceForm.type}
                  onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value })}
                  placeholder="Notes / PYQ / Template / Guide"
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs font-medium">Slug</span>
                <Input
                  value={resourceForm.slug}
                  onChange={(e) => setResourceForm({ ...resourceForm, slug: e.target.value })}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs font-medium">Description</span>
                <textarea
                  value={resourceForm.description}
                  onChange={(e) =>
                    setResourceForm({
                      ...resourceForm,
                      description: e.target.value,
                    })
                  }
                  className="min-h-24 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-xs font-medium">Access</span>
                  <select
                    value={resourceForm.visibility}
                    onChange={(e) =>
                      setResourceForm({
                        ...resourceForm,
                        visibility: e.target.value as "free" | "paid",
                      })
                    }
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    <option value="free">Free</option>
                    <option value="paid">Paid</option>
                  </select>
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-medium">Price</span>
                  <Input
                    type="number"
                    min="0"
                    value={resourceForm.price}
                    onChange={(e) =>
                      setResourceForm({
                        ...resourceForm,
                        price: e.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={resourceForm.is_published}
                  onChange={(e) =>
                    setResourceForm({
                      ...resourceForm,
                      is_published: e.target.checked,
                    })
                  }
                />{" "}
                Published and visible in the library
              </label>

              {resourceForm.id ? (
                <div className="space-y-3 rounded-xl border border-hairline bg-background p-4">
                  <p className="text-xs font-medium">Files</p>
                  <p className="text-[11px] leading-5 text-muted-foreground">
                    Stored privately. Free resources are downloadable by any signed-in student; paid
                    resources unlock only after verified payment.
                  </p>
                  {resourceFilesLoading ? (
                    <p className="text-xs text-muted-foreground">Loading files…</p>
                  ) : resourceFilesError ? (
                    <p className="flex items-center justify-between gap-3 text-xs text-destructive">
                      <span>Couldn&rsquo;t load files.</span>
                      <button
                        type="button"
                        onClick={() => void loadResourceFiles(resourceForm.id!)}
                        className="shrink-0 underline"
                      >
                        Retry
                      </button>
                    </p>
                  ) : resourceFiles.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No files uploaded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {resourceFiles.map((file) => (
                        <div
                          key={file.id}
                          className="flex items-center gap-3 rounded-lg border border-hairline bg-surface px-3 py-2"
                        >
                          <FileText className="h-4 w-4 shrink-0 text-[var(--cm-gold)]" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">{file.file_name}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {file.file_size
                                ? `${(file.file_size / (1024 * 1024)).toFixed(1)} MB`
                                : "File"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void removeResourceFile(file)}
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-destructive/20 text-destructive hover:bg-destructive/10"
                            aria-label={`Remove ${file.file_name}`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-hairline px-4 py-4 text-center text-xs text-muted-foreground transition-colors hover:bg-muted">
                    <Upload className="h-4 w-4" />
                    {resourceUploading ? "Uploading…" : "Add files — any type, multiple allowed"}
                    <input
                      type="file"
                      multiple
                      disabled={resourceUploading}
                      className="hidden"
                      onChange={(e) => {
                        const selected = Array.from(e.target.files ?? []);
                        if (selected.length && resourceForm.id)
                          void uploadResourceFiles(resourceForm.id, selected);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-hairline bg-background p-4 text-xs text-muted-foreground">
                  Save this resource first to attach files.
                </p>
              )}
            </CatalogForm>
          ) : (
            <button
              onClick={() => setResourceForm(emptyResource(subjects[0]?.id ?? ""))}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--cm-border-strong)] bg-[var(--cm-surface)] px-5 py-6 text-sm font-medium text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-surface)]"
            >
              <Plus className="h-4 w-4" /> Add resource
            </button>
          ) : semesterForm ? (
            <CatalogForm
              title={semesterForm.id ? "Edit semester" : "New semester"}
              onClose={() => setSemesterForm(null)}
              onSave={() => void saveSemester()}
              saving={saving}
            >
              <label className="space-y-2">
                <span className="text-xs font-medium">Name</span>
                <Input
                  value={semesterForm.name}
                  onChange={(e) =>
                    setSemesterForm({
                      ...semesterForm,
                      name: e.target.value,
                      slug: semesterForm.slug || slugify(e.target.value),
                    })
                  }
                  placeholder="Semester 1"
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs font-medium">Branch</span>
                <select
                  value={semesterForm.branch_id}
                  onChange={(e) =>
                    setSemesterForm({
                      ...semesterForm,
                      branch_id: e.target.value,
                    })
                  }
                  className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="">Select branch</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-xs font-medium">Slug</span>
                  <Input
                    value={semesterForm.slug}
                    onChange={(e) => setSemesterForm({ ...semesterForm, slug: e.target.value })}
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-medium">Sort order</span>
                  <Input
                    type="number"
                    value={semesterForm.sort_order}
                    onChange={(e) =>
                      setSemesterForm({
                        ...semesterForm,
                        sort_order: e.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <p className="text-[11px] leading-5 text-muted-foreground">
                Controls where this semester appears in the Semester filter — lower sort order
                shows first.
              </p>
            </CatalogForm>
          ) : subjectForm ? (
            <CatalogForm
              title={subjectForm.id ? "Edit subject" : "New subject"}
              onClose={() => setSubjectForm(null)}
              onSave={() => void saveSubject()}
              saving={saving}
            >
              <label className="space-y-2">
                <span className="text-xs font-medium">Name</span>
                <Input
                  value={subjectForm.name}
                  onChange={(e) =>
                    setSubjectForm({
                      ...subjectForm,
                      name: e.target.value,
                      slug: subjectForm.slug || slugify(e.target.value),
                    })
                  }
                  placeholder="Data Structures"
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs font-medium">Semester</span>
                <select
                  value={subjectForm.semester_id}
                  onChange={(e) =>
                    setSubjectForm({
                      ...subjectForm,
                      semester_id: e.target.value,
                    })
                  }
                  className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="">Select semester</option>
                  {semesters.map((semester) => (
                    <option key={semester.id} value={semester.id}>
                      {semester.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-xs font-medium">Slug</span>
                  <Input
                    value={subjectForm.slug}
                    onChange={(e) => setSubjectForm({ ...subjectForm, slug: e.target.value })}
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-medium">Code</span>
                  <Input
                    value={subjectForm.code}
                    onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                    placeholder="CS201"
                  />
                </label>
              </div>
              <label className="space-y-2">
                <span className="text-xs font-medium">Description</span>
                <textarea
                  value={subjectForm.description}
                  onChange={(e) =>
                    setSubjectForm({
                      ...subjectForm,
                      description: e.target.value,
                    })
                  }
                  className="min-h-24 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
            </CatalogForm>
          ) : (
            <div className="space-y-3">
              <button
                onClick={() =>
                  setSemesterForm(emptySemester(branches[0]?.id ?? "", semesters.length + 1))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--cm-border-strong)] bg-[var(--cm-surface)] px-5 py-6 text-sm font-medium text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-surface)]"
              >
                <Plus className="h-4 w-4" /> Add semester
              </button>
              <button
                onClick={() => setSubjectForm(emptySubject(semesters[0]?.id ?? ""))}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--cm-border-strong)] bg-[var(--cm-surface)] px-5 py-6 text-sm font-medium text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-surface)]"
              >
                <Plus className="h-4 w-4" /> Add subject
              </button>
            </div>
          )}

          <div className="mt-4 rounded-2xl border border-hairline bg-surface p-5 text-xs leading-6 text-muted-foreground">
            <div className="flex items-center gap-2 text-foreground">
              <FileText className="h-4 w-4" /> Admin controls
            </div>
            <p className="mt-2">
              Deleting a service that is already referenced by requests may be blocked by the
              database. Deactivate it instead when you need to keep historical requests intact.
            </p>
          </div>
        </div>
      </div>
    </Card>

    <AlertDialog
      open={!!pendingDelete}
      onOpenChange={(open) => {
        if (!open) setPendingDelete(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{pendingDelete?.title}</AlertDialogTitle>
          <AlertDialogDescription>{pendingDelete?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={deleteBusy}
            onClick={(event) => {
              // Radix closes the dialog on click by default; we close it
              // ourselves once the delete finishes so the busy state stays
              // visible while the request is in flight.
              event.preventDefault();
              pendingDelete?.onConfirm();
            }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleteBusy ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}

function CatalogForm({
  title,
  children,
  onClose,
  onSave,
  saving,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <div className="rounded-2xl border border-hairline bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-medium">{title}</h3>
        <button
          onClick={onClose}
          className="rounded-full p-2 transition-colors hover:bg-muted"
          aria-label="Close form"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-5 space-y-4">{children}</div>
      <div className="mt-6 flex gap-2">
        <Button onClick={onSave} disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save"}
        </Button>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
