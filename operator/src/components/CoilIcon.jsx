import SvgIcon from '@mui/material/SvgIcon';

/** A steel coil lying on its side - MUI's icon set has nothing that reads as one. */
export default function CoilIcon(props) {
  return (
    <SvgIcon viewBox="0 0 48 48" {...props}>
      <path d="M15 8h22c4.4 0 8 7.2 8 16s-3.6 16-8 16H15z" opacity="0.45" />
      <path d="M22 8h2.5c4.4 2.5 7 9 7 16s-2.6 13.5-7 16H22c4.4-2.5 7-9 7-16S26.4 10.5 22 8z" opacity="0.35" />
      <ellipse cx="15" cy="24" rx="11" ry="16" />
      <g fill="none" stroke="#fff" strokeWidth="1.6">
        <ellipse cx="15" cy="24" rx="8.2" ry="12.2" opacity="0.75" />
        <ellipse cx="15" cy="24" rx="5.6" ry="8.6" opacity="0.75" />
      </g>
      <ellipse cx="15" cy="24" rx="3.2" ry="5.2" fill="#fff" />
    </SvgIcon>
  );
}
