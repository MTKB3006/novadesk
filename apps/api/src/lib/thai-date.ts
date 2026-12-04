const TIME_ZONE = 'Asia/Bangkok'

/** วันที่ตามเวลาประเทศไทยในรูปแบบ YYYY-MM-DD */
export const toThaiIsoDate = (value: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(value)

/** แปลง YYYY-MM-DD เป็นวันที่แบบพุทธศักราช เช่น 30 ก.ย. 2569 */
export const formatThaiIsoDate = (date: string) =>
  new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(new Date(`${date}T00:00:00+07:00`))
