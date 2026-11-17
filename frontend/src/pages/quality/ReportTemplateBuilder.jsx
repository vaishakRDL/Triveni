import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import VisibilityIcon from '@mui/icons-material/Visibility';
import PageHeader from '../../components/common/PageHeader';
import { previewReportTemplate } from '../../api/qualityReportTemplate.api';
import {
  useReportTemplate,
  useReportTemplateFieldSources,
  useCreateReportTemplate,
  useUpdateReportTemplate,
} from '../../hooks/useQualityReportTemplates';
import { useMachines } from '../../hooks/useMachines';

const SECTION_TYPE_LABELS = {
  fieldGrid: 'Field Grid (label / value pairs)',
  slitTable: 'Slit-wise Width & Weight Table',
  thicknessGrid: 'Thickness Grid',
  highlightValue: 'Highlight Value (single callout)',
  visualChecks: 'Visual Checks Table',
  otherParameters: 'Other Parameters Table',
  remarks: 'Remarks / Notes Block',
  signatures: 'Signature Lines',
  unitTable: 'Grouped Table (Sr. No. × unit × metrics)',
  unitSubpointGrid: 'Grouped Sub-point Grid (per unit)',
  unitValueGrid: 'Grouped Value Grid (per unit)',
  unitCheckGrid: 'Grouped OK/NG Checks (per unit)',
};

const uid = () => `new-${Math.random().toString(36).slice(2)}`;

function newSection(type) {
  const key = uid();
  switch (type) {
    case 'fieldGrid':
      return { key, type, title: 'New Section', columns: 2, fields: [] };
    case 'slitTable':
      return { key, type, title: 'Slit-wise Width & Weight' };
    case 'thicknessGrid':
      return { key, type, title: 'Thickness (mm)' };
    case 'highlightValue':
      return { key, type, label: '', source: '', unit: '' };
    case 'visualChecks':
      return { key, type, title: 'Quality Checks', checks: [] };
    case 'otherParameters':
      return { key, type, title: 'Other Parameters' };
    case 'remarks':
      return { key, type, title: 'Remarks', source: 'remarks' };
    case 'signatures':
      return { key, type, labels: ['Signature'] };
    case 'unitTable':
      return { key, type, title: 'New Grouped Table', units: ['Unit 1', 'Unit 2'], metrics: ['Value'], rowCount: 10, totalRowLabel: '' };
    case 'unitSubpointGrid':
      return { key, type, title: 'New Sub-point Grid', units: ['Unit 1', 'Unit 2'], subpoints: ['Point 1'], rows: ['Row 1'] };
    case 'unitValueGrid':
      return { key, type, title: 'New Value Grid', units: ['Unit 1', 'Unit 2'], rows: ['Row 1'] };
    case 'unitCheckGrid':
      return { key, type, title: 'New Check Grid', units: ['Unit 1', 'Unit 2'], checks: ['Check 1'] };
    default:
      return { key, type };
  }
}

/** Strips UI-only keys (the local `key` used for React lists) before this section goes to the
 * API - the backend's layout_json never sees them. */
function toApiSection(section) {
  const { key, ...rest } = section;
  return rest;
}

function fromApiSection(section) {
  return { key: uid(), ...section };
}

/** A short free-text list editor - used for visualChecks' "checks" and signatures' "labels",
 * both just arrays of strings with no other structure. */
function StringListEditor({ items, onChange, addLabel, itemLabel }) {
  return (
    <Stack spacing={1}>
      {items.map((value, idx) => (
        <Stack key={idx} direction="row" spacing={1} alignItems="center">
          <TextField
            size="small"
            fullWidth
            label={`${itemLabel} ${idx + 1}`}
            value={value}
            onChange={(e) => onChange(items.map((v, i) => (i === idx ? e.target.value : v)))}
          />
          <IconButton size="small" color="error" onClick={() => onChange(items.filter((_, i) => i !== idx))}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Stack>
      ))}
      <Button size="small" startIcon={<AddIcon />} onClick={() => onChange([...items, ''])} sx={{ alignSelf: 'flex-start' }}>
        {addLabel}
      </Button>
    </Stack>
  );
}

function FieldGridEditor({ section, onChange, fieldSourceOptions }) {
  const setFields = (fields) => onChange({ ...section, fields });
  const updateField = (idx, patch) => setFields(section.fields.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          label="Section Title"
          size="small"
          fullWidth
          value={section.title || ''}
          onChange={(e) => onChange({ ...section, title: e.target.value })}
        />
        <TextField
          select
          label="Columns"
          size="small"
          sx={{ minWidth: 140 }}
          value={section.columns || 2}
          onChange={(e) => onChange({ ...section, columns: Number(e.target.value) })}
        >
          {[1, 2, 3, 4].map((n) => (
            <MenuItem key={n} value={n}>
              {n}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <Stack spacing={1}>
        {section.fields.map((f, idx) => (
          <Stack key={idx} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
            <TextField
              size="small"
              label="Label"
              value={f.label}
              onChange={(e) => updateField(idx, { label: e.target.value })}
              sx={{ minWidth: 200 }}
            />
            <TextField
              select
              size="small"
              label="Field"
              value={f.source}
              onChange={(e) => updateField(idx, { source: e.target.value })}
              sx={{ minWidth: 220 }}
            >
              {fieldSourceOptions.map((opt) => (
                <MenuItem key={opt.source} value={opt.source}>
                  {opt.label}
                </MenuItem>
              ))}
            </TextField>
            <IconButton size="small" color="error" onClick={() => setFields(section.fields.filter((_, i) => i !== idx))}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Stack>
        ))}
        <Button
          size="small"
          startIcon={<AddIcon />}
          onClick={() => setFields([...section.fields, { label: '', source: fieldSourceOptions[0]?.source || '' }])}
          sx={{ alignSelf: 'flex-start' }}
        >
          Add Field
        </Button>
      </Stack>
    </Stack>
  );
}

function SectionEditor({ section, index, total, onChange, onRemove, onMove, fieldSourceOptions }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 1.5 }}>
      <Stack direction="row" spacing={1} alignItems="flex-start">
        <Stack alignItems="center" sx={{ pt: 0.5 }}>
          <Chip size="small" label={index + 1} sx={{ mb: 0.5 }} />
        </Stack>
        <Stack spacing={1.5} sx={{ flex: 1 }}>
          <Typography variant="subtitle2" fontWeight={700}>
            {SECTION_TYPE_LABELS[section.type] || section.type}
          </Typography>

          {section.type === 'fieldGrid' && (
            <FieldGridEditor section={section} onChange={onChange} fieldSourceOptions={fieldSourceOptions} />
          )}

          {(section.type === 'slitTable' || section.type === 'thicknessGrid' || section.type === 'otherParameters') && (
            <TextField
              label="Section Title"
              size="small"
              fullWidth
              value={section.title || ''}
              onChange={(e) => onChange({ ...section, title: e.target.value })}
            />
          )}

          {section.type === 'highlightValue' && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Label"
                size="small"
                fullWidth
                value={section.label || ''}
                onChange={(e) => onChange({ ...section, label: e.target.value })}
              />
              <TextField
                select
                label="Field"
                size="small"
                sx={{ minWidth: 220 }}
                value={section.source || ''}
                onChange={(e) => onChange({ ...section, source: e.target.value })}
              >
                {fieldSourceOptions.map((opt) => (
                  <MenuItem key={opt.source} value={opt.source}>
                    {opt.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Unit"
                size="small"
                placeholder="e.g. mm"
                sx={{ minWidth: 100 }}
                value={section.unit || ''}
                onChange={(e) => onChange({ ...section, unit: e.target.value })}
              />
            </Stack>
          )}

          {section.type === 'visualChecks' && (
            <Stack spacing={1.5}>
              <TextField
                label="Section Title"
                size="small"
                fullWidth
                value={section.title || ''}
                onChange={(e) => onChange({ ...section, title: e.target.value })}
              />
              <StringListEditor
                items={section.checks || []}
                onChange={(checks) => onChange({ ...section, checks })}
                addLabel="Add Check"
                itemLabel="Check"
              />
            </Stack>
          )}

          {section.type === 'remarks' && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Section Title"
                size="small"
                fullWidth
                value={section.title || ''}
                onChange={(e) => onChange({ ...section, title: e.target.value })}
              />
              <TextField
                select
                label="Field"
                size="small"
                sx={{ minWidth: 220 }}
                value={section.source || ''}
                onChange={(e) => onChange({ ...section, source: e.target.value })}
              >
                {fieldSourceOptions.map((opt) => (
                  <MenuItem key={opt.source} value={opt.source}>
                    {opt.label}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          )}

          {section.type === 'signatures' && (
            <StringListEditor
              items={section.labels || []}
              onChange={(labels) => onChange({ ...section, labels })}
              addLabel="Add Signature Line"
              itemLabel="Signature Label"
            />
          )}

          {/* unitTable/unitSubpointGrid/unitValueGrid/unitCheckGrid: lines with multiple parallel
              physical units per lot (e.g. CTL/Shearing's up-to-4 packets), where the underlying
              inspection parameters must be named "<unit> - Sr <n> - <metric>" (unitTable),
              "<unit> - <row> - <subpoint>" (unitSubpointGrid), "<unit> - <row>" (unitValueGrid) or
              "<unit> - <check>" (unitCheckGrid) for this section to find them - see
              qualityReportFields.js. */}
          {['unitTable', 'unitSubpointGrid', 'unitValueGrid', 'unitCheckGrid'].includes(section.type) && (
            <Stack spacing={1.5}>
              <TextField
                label="Section Title"
                size="small"
                fullWidth
                value={section.title || ''}
                onChange={(e) => onChange({ ...section, title: e.target.value })}
              />
              <Typography variant="caption" color="text.secondary">
                Units (the parallel columns, e.g. Packet 1-4)
              </Typography>
              <StringListEditor
                items={section.units || []}
                onChange={(units) => onChange({ ...section, units })}
                addLabel="Add Unit"
                itemLabel="Unit"
              />

              {section.type === 'unitTable' && (
                <>
                  <Typography variant="caption" color="text.secondary">
                    Metrics (columns per unit, e.g. Length, Pcs., Wt - (Kgs))
                  </Typography>
                  <StringListEditor
                    items={section.metrics || []}
                    onChange={(metrics) => onChange({ ...section, metrics })}
                    addLabel="Add Metric"
                    itemLabel="Metric"
                  />
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <TextField
                      label="Sr. No. Rows"
                      type="number"
                      size="small"
                      sx={{ width: 160 }}
                      value={section.rowCount || 1}
                      onChange={(e) => onChange({ ...section, rowCount: Number(e.target.value) })}
                      inputProps={{ min: 1, max: 50 }}
                    />
                    <TextField
                      label="Total Row Label (optional)"
                      size="small"
                      fullWidth
                      placeholder="e.g. Total Output Wt."
                      value={section.totalRowLabel || ''}
                      onChange={(e) => onChange({ ...section, totalRowLabel: e.target.value })}
                    />
                  </Stack>
                </>
              )}

              {section.type === 'unitSubpointGrid' && (
                <>
                  <Typography variant="caption" color="text.secondary">
                    Sub-points (e.g. W.S., Center, D.S.)
                  </Typography>
                  <StringListEditor
                    items={section.subpoints || []}
                    onChange={(subpoints) => onChange({ ...section, subpoints })}
                    addLabel="Add Sub-point"
                    itemLabel="Sub-point"
                  />
                  <Typography variant="caption" color="text.secondary">
                    Rows (e.g. Thickness - Start, Thickness - End, Actual Width of I/P Coil)
                  </Typography>
                  <StringListEditor
                    items={section.rows || []}
                    onChange={(rows) => onChange({ ...section, rows })}
                    addLabel="Add Row"
                    itemLabel="Row"
                  />
                </>
              )}

              {section.type === 'unitValueGrid' && (
                <>
                  <Typography variant="caption" color="text.secondary">
                    Rows (e.g. Actual Length, Coil - Start Time, Coil - End Time)
                  </Typography>
                  <StringListEditor
                    items={section.rows || []}
                    onChange={(rows) => onChange({ ...section, rows })}
                    addLabel="Add Row"
                    itemLabel="Row"
                  />
                </>
              )}

              {section.type === 'unitCheckGrid' && (
                <>
                  <Typography variant="caption" color="text.secondary">
                    Checks (e.g. Burr on Cut Edges, Rust, Waviness, Damage, Scratch)
                  </Typography>
                  <StringListEditor
                    items={section.checks || []}
                    onChange={(checks) => onChange({ ...section, checks })}
                    addLabel="Add Check"
                    itemLabel="Check"
                  />
                </>
              )}
            </Stack>
          )}
        </Stack>
        <Stack alignItems="center">
          <IconButton size="small" onClick={() => onMove(index, -1)} disabled={index === 0}>
            <ArrowUpwardIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" onClick={() => onMove(index, 1)} disabled={index === total - 1}>
            <ArrowDownwardIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" color="error" onClick={() => onRemove(index)}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>
    </Paper>
  );
}

export default function ReportTemplateBuilder() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;

  const { data: existing, isLoading: loadingExisting } = useReportTemplate(isEdit ? Number(id) : undefined);
  const { data: fieldSourceData } = useReportTemplateFieldSources();
  const fieldSourceOptions = fieldSourceData?.fields || [];
  const createTemplate = useCreateReportTemplate();
  const updateTemplate = useUpdateReportTemplate();

  const [templateName, setTemplateName] = useState('');
  const [reportType, setReportType] = useState('INSPECTION_REPORT');
  const [machine, setMachine] = useState(null); // null = the default/fallback template
  const [isDefault, setIsDefault] = useState(false);
  const [machineSearch, setMachineSearch] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [tagline, setTagline] = useState('');
  const [certification, setCertification] = useState('');
  const [title, setTitle] = useState('');
  const [pageLayout, setPageLayout] = useState('portrait');
  const [sections, setSections] = useState([]);
  const [addSectionType, setAddSectionType] = useState('fieldGrid');
  const [loaded, setLoaded] = useState(!isEdit);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState(null);

  const { data: machineData } = useMachines({ search: machineSearch, pageSize: 20 });
  const machineOptions = machineData?.data || [];

  useEffect(() => {
    if (isEdit && existing && !loaded) {
      setTemplateName(existing.template_name);
      setReportType(existing.report_type || 'INSPECTION_REPORT');
      setIsDefault(!existing.machine_id);
      if (existing.machine_id) {
        setMachine({ id: existing.machine_id, machine_code: existing.machine_code, machine_name: existing.machine_name });
      }
      const layout = existing.layout_json || {};
      setCompanyName(layout.letterhead?.companyName || '');
      setTagline(layout.letterhead?.tagline || '');
      setCertification(layout.letterhead?.certification || '');
      setTitle(layout.title || '');
      setPageLayout(layout.pageLayout === 'landscape' ? 'landscape' : 'portrait');
      setSections((layout.sections || []).map(fromApiSection));
      setLoaded(true);
    }
  }, [isEdit, existing, loaded]);

  const addSection = () => setSections((s) => [...s, newSection(addSectionType)]);
  const updateSection = (idx, next) => setSections((s) => s.map((sec, i) => (i === idx ? next : sec)));
  const removeSection = (idx) => setSections((s) => s.filter((_, i) => i !== idx));
  const moveSection = (idx, dir) =>
    setSections((s) => {
      const next = [...s];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return s;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });

  const buildLayoutJson = () => ({
    letterhead: { companyName: companyName || undefined, tagline: tagline || undefined, certification: certification || undefined },
    title,
    pageLayout,
    sections: sections.map(toApiSection),
  });

  const mutation = isEdit ? updateTemplate : createTemplate;

  const submit = async () => {
    const payload = {
      machineId: isDefault ? null : machine?.id,
      reportType,
      templateName,
      layoutJson: buildLayoutJson(),
    };
    if (isEdit) {
      await updateTemplate.mutateAsync({ id: Number(id), payload });
    } else {
      await createTemplate.mutateAsync(payload);
    }
    navigate('/master?tab=report-templates');
  };

  const handlePreview = async () => {
    setPreviewError(null);
    setPreviewing(true);
    try {
      await previewReportTemplate(isDefault ? null : machine?.id, buildLayoutJson());
    } catch (err) {
      setPreviewError(err.response?.data?.message || 'Could not render a preview');
    } finally {
      setPreviewing(false);
    }
  };

  const valid = templateName.trim() && title.trim() && (isDefault || !!machine) && sections.length > 0;

  return (
    <Box>
      <PageHeader
        title={isEdit ? 'Edit Report Template' : 'New Report Template'}
        subtitle="Which machine this applies to, the letterhead/title, then the sections the PDF will contain"
        actions={
          <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/master?tab=report-templates')}>
            Back
          </Button>
        }
      />

      {isEdit && !loaded ? (
        <Stack alignItems="center" justifyContent="center" sx={{ py: 10 }}>
          <CircularProgress />
        </Stack>
      ) : (
        <>
          <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
            <Stack spacing={2}>
              <TextField label="Template Name" value={templateName} onChange={(e) => setTemplateName(e.target.value)} required fullWidth />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
                <TextField
                  select
                  label="Report Type"
                  size="small"
                  sx={{ minWidth: 220 }}
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  disabled={isEdit}
                  helperText={isEdit ? 'Cannot be changed after creation' : undefined}
                >
                  <MenuItem value="INSPECTION_REPORT">Last Piece Inspection Report</MenuItem>
                  <MenuItem value="FPI_REPORT">First Piece Inspection Report</MenuItem>
                </TextField>
                <TextField
                  select
                  label="Applies To"
                  size="small"
                  sx={{ minWidth: 220 }}
                  value={isDefault ? 'default' : 'machine'}
                  onChange={(e) => setIsDefault(e.target.value === 'default')}
                  disabled={isEdit}
                  helperText={isEdit ? 'Cannot be changed after creation' : undefined}
                >
                  <MenuItem value="default">Default (every machine without their own)</MenuItem>
                  <MenuItem value="machine">One specific machine</MenuItem>
                </TextField>
                {!isDefault && (
                  <Autocomplete
                    options={machineOptions}
                    value={machine}
                    isOptionEqualToValue={(opt, val) => opt.id === val.id}
                    getOptionLabel={(opt) => `${opt.machine_code} - ${opt.machine_name}`}
                    filterOptions={(x) => x}
                    onInputChange={(e, value) => setMachineSearch(value)}
                    onChange={(e, value) => setMachine(value)}
                    disabled={isEdit}
                    renderInput={(params) => <TextField {...params} label="Machine" required placeholder="Search by code or name" />}
                    sx={{ flex: 1, minWidth: 260 }}
                  />
                )}
              </Stack>
            </Stack>
          </Paper>

          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            Letterhead &amp; Title
          </Typography>
          <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField label="Company Name" size="small" fullWidth value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                <TextField label="Tagline" size="small" fullWidth value={tagline} onChange={(e) => setTagline(e.target.value)} />
                <TextField label="Certification Line" size="small" fullWidth value={certification} onChange={(e) => setCertification(e.target.value)} />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Report Title"
                  required
                  fullWidth
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. QUALITY INSPECTION REPORT"
                />
                <TextField
                  select
                  label="Page Orientation"
                  size="small"
                  sx={{ minWidth: 200 }}
                  value={pageLayout}
                  onChange={(e) => setPageLayout(e.target.value)}
                  helperText="Landscape gives wide grouped tables more room"
                >
                  <MenuItem value="portrait">Portrait</MenuItem>
                  <MenuItem value="landscape">Landscape</MenuItem>
                </TextField>
              </Stack>
            </Stack>
          </Paper>

          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            Sections
          </Typography>

          {sections.map((section, idx) => (
            <SectionEditor
              key={section.key}
              section={section}
              index={idx}
              total={sections.length}
              onChange={(next) => updateSection(idx, next)}
              onRemove={removeSection}
              onMove={moveSection}
              fieldSourceOptions={fieldSourceOptions}
            />
          ))}

          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
            <TextField
              select
              size="small"
              label="Section Type"
              value={addSectionType}
              onChange={(e) => setAddSectionType(e.target.value)}
              sx={{ minWidth: 260 }}
            >
              {Object.entries(SECTION_TYPE_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <Button startIcon={<AddIcon />} onClick={addSection}>
              Add Section
            </Button>
          </Stack>

          <Divider sx={{ mb: 3 }} />

          {previewError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {previewError}
            </Alert>
          )}
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {mutation.error.response?.data?.message || 'Save failed'}
            </Alert>
          )}

          <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
            <Button variant="contained" size="large" disabled={!valid || mutation.isPending} onClick={submit}>
              {mutation.isPending ? 'Saving...' : 'Save Template'}
            </Button>
            <Button
              variant="outlined"
              size="large"
              startIcon={<VisibilityIcon />}
              disabled={previewing || sections.length === 0}
              onClick={handlePreview}
            >
              {previewing ? 'Rendering...' : 'Preview PDF'}
            </Button>
            <Button size="large" onClick={() => navigate('/master?tab=report-templates')}>
              Cancel
            </Button>
          </Stack>
        </>
      )}
    </Box>
  );
}
