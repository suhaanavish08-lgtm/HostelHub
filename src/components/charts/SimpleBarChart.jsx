// One reusable bar chart (Recharts) used on the overview and report pages.
// Single series, one colour, thin rounded bars, soft grid, hover tooltip.
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

const BAR_COLOR = '#e2622b'                                    // brand orange
const TRACK_COLOR = '#f1ede6'                                  // light track = 100%

// data:    [{ name: 'ABH', value: 12, detail: '12 of 40 beds' }]   (detail is optional, shown on hover)
// percent: true → values are 0–100 and a full-height track shows the 100% mark
export default function SimpleBarChart({ data, valueLabel, format = (v) => v, height = 260, percent = false }) {
  return (
    <figure>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e7e5e4" />  {/* light horizontal lines */}
            <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#57534e', fontSize: 12 }} />
            <YAxis allowDecimals={false} domain={percent ? [0, 100] : [0, 'auto']} tickLine={false} axisLine={false}
              tick={{ fill: '#78716c', fontSize: 11 }} tickFormatter={percent ? (v) => `${v}%` : format} />
            <Tooltip                                                             // hover box
              cursor={{ fill: 'rgba(0,0,0,0.04)' }}
              contentStyle={{ background: '#ffffff', border: '1px solid #e7e5e4', borderRadius: 12, color: '#292524' }}
              labelStyle={{ color: '#1c1917', fontWeight: 600 }}
              formatter={(value, _name, item) => [
                item.payload.detail || (percent ? `${value}%` : format(value)), valueLabel]}
            />
            <Bar dataKey="value" name={valueLabel} fill={BAR_COLOR} radius={[4, 4, 0, 0]} maxBarSize={36}
              background={percent ? { fill: TRACK_COLOR, radius: [4, 4, 0, 0] } : false}
              isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* Same numbers as a table for screen readers */}
      <table className="sr-only">
        <caption>{valueLabel}</caption>
        <tbody>
          {data.map((d) => <tr key={d.name}><th>{d.name}</th><td>{d.detail || (percent ? `${d.value}%` : format(d.value))}</td></tr>)}
        </tbody>
      </table>
    </figure>
  )
}
