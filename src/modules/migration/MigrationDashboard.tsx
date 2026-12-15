import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Box, Button, Card, CardContent, CircularProgress, FormControl, InputLabel, MenuItem, Select, Stack, Typography } from "@mui/material";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined";
import { getImportStatus, migrationTypes, startImport, type MigrationRun, type MigrationType } from "../../services/migrationImportService";
import { useConfirm } from "../../components/feedback/ConfirmProvider";

export default function MigrationDashboard() {
  const [type, setType] = useState<MigrationType>("customers");
  const [file, setFile] = useState<File | null>(null);
  const [run, setRun] = useState<MigrationRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const selected = migrationTypes.find((entry) => entry.value === type)!;
  const confirm = useConfirm();
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!run?.name || ["Completed", "Failed"].includes(run.status)) return;
    const timer = window.setTimeout(() => getImportStatus(run.name).then(setRun).catch((e: unknown) => {
      const err = e as { response?: { data?: { detail?: unknown } }; message?: string };
      setError(String(err.response?.data?.detail || err.message || "Could not read import status."));
    }), 2000);
    return () => window.clearTimeout(timer);
  }, [run]);

  const start = async () => {
    if (!file) return;
    const confirmed = await confirm({
      title: `Import ${selected.label} into ERPNext?`,
      message: <>The rows of <strong>{file.name}</strong> create or update {selected.label.toLowerCase()} records in ERPNext. This cannot be undone from here; rows that fail are listed in the summary.</>,
      confirmLabel: "Run import",
      tone: "warning",
    });
    if (!confirmed) return;
    setError(""); setRun(null); setBusy(true); setUploadProgress(0);
    try {
      const started = await startImport(file, type, setUploadProgress);
      setRun({ ...started, status: started.status || "Preparing upload", import_type: type });
    } catch (e) {
      const err = e as { response?: { data?: { detail?: unknown } }; message?: string };
      setError(String(err.response?.data?.detail || err.message || "Could not start import."));
    } finally { setBusy(false); }
  };

  const resultJson = run?.result;
  const summary = useMemo(() => {
    try { return resultJson ? JSON.parse(resultJson) as Record<string, unknown> : null; } catch { return null; }
  }, [resultJson]);
  const errors = Array.isArray(summary?.errors) ? summary.errors as Record<string, unknown>[] : [];

  return <Box>
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 0.5 }}>
      <CloudUploadOutlinedIcon color="primary" /><Typography variant="h4">Data Migration</Typography>
    </Stack>
    <Typography color="text.secondary" sx={{ mb: 2 }}>Import legacy data into ERPNext without leaving the unified platform.</Typography>
    <Card sx={{ maxWidth: 900, mb: 2 }}><CardContent sx={{ p: { xs: 2, md: 3 } }}>
      <Stack spacing={2}>
        <FormControl fullWidth><InputLabel id="migration-type">Import type</InputLabel>
          <Select labelId="migration-type" value={type} label="Import type" onChange={(e) => { setType(e.target.value as MigrationType); setRun(null); }}>
            {migrationTypes.map((x) => <MenuItem key={x.value} value={x.value}>{x.label}</MenuItem>)}
          </Select>
        </FormControl>
        <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: "background.subtle" }}>
          <Typography variant="body2" color="text.secondary">Expected worksheet(s)</Typography><Typography sx={{ fontWeight: 600 }}>{selected.sheets}</Typography>
        </Box>
        <Button variant="outlined" startIcon={<CloudUploadOutlinedIcon />} sx={{ alignSelf: "flex-start" }} onClick={() => fileInput.current?.click()}>
          {file ? "Choose a different workbook" : "Browse for workbook"}
        </Button>
        <input ref={fileInput} hidden type="file" accept=".xlsx,.xls,.csv" tabIndex={-1} aria-hidden
          onChange={(e) => { setFile(e.target.files?.[0] || null); setRun(null); e.target.value = ""; }} />
        {file && <Typography variant="body2" color="text.secondary">{file.name} ({(file.size / 1048576).toFixed(1)} MB)</Typography>}
        {error && <Alert severity="error">{error}</Alert>}
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Button variant="contained" startIcon={busy ? <CircularProgress size={18} color="inherit" /> : <PlayArrowOutlinedIcon />}
            disabled={!file || busy || (!!run && !["Completed", "Failed"].includes(run.status))} onClick={start}>{busy ? "Uploading " + uploadProgress + "%" : "Run import"}</Button>
          {run && <Typography color="text.secondary">{run.status}</Typography>}
        </Stack>
      </Stack>
    </CardContent></Card>
    {run?.status === "Failed" && run.error_message && <Alert severity="error" sx={{ mb: 2, whiteSpace: "pre-wrap" }}>{run.error_message}</Alert>}
    {run?.status === "Completed" && <Card sx={{ maxWidth: 900 }}><CardContent>
      <Typography variant="h6" sx={{ mb: 1.5 }}>Import summary</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        {["created", "updated", "skipped", "failed"].filter((k) => summary?.[k] !== undefined).map((k) =>
          <Alert key={k} severity={k === "failed" && Number(summary?.[k]) > 0 ? "warning" : "success"} sx={{ py: 0 }}>{k}: {String(summary?.[k])}</Alert>)}
      </Stack>
      {errors.slice(0, 100).map((row, i) => <Alert key={i} severity="warning" sx={{ mt: 1 }}>{String(row.error || "A source row failed.")}</Alert>)}
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>Run ID: {run.name}</Typography>
    </CardContent></Card>}
  </Box>;
}



