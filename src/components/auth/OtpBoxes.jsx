import { useRef } from 'react'

// One box per digit, with paste and one-time-code autofill. `value` is an
// array of single digits of `length`.
const OtpBoxes = ({ value, onChange, length = 6, autoFocus = true, label = 'Code' }) => {
  const inputsRef = useRef([])
  const focusBox = (index) => inputsRef.current[index]?.focus()

  const fillFrom = (start, text) => {
    const chars = text.replace(/\D/g, '').slice(0, length - start).split('')
    if (chars.length === 0) return
    onChange(value.map((digit, index) => (index >= start && index < start + chars.length ? chars[index - start] : digit)))
    focusBox(Math.min(start + chars.length, length - 1))
  }

  const clearBox = (index) => onChange(value.map((digit, i) => (i === index ? '' : digit)))

  const handleChange = (index) => (event) => {
    const text = event.target.value
    if (!text) {
      clearBox(index)
      return
    }
    // A keystroke over an existing digit gives two characters: keep the new one.
    fillFrom(index, text.length > 2 ? text : text.slice(-1))
  }

  const handleKeyDown = (index) => (event) => {
    if (event.key === 'Backspace' && !value[index] && index > 0) {
      event.preventDefault()
      clearBox(index - 1)
      focusBox(index - 1)
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      focusBox(index - 1)
    } else if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault()
      focusBox(index + 1)
    }
  }

  return (
    <div className={`otp-boxes ${length > 4 ? 'otp-boxes--long' : ''}`} role="group" aria-label={label}>
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            inputsRef.current[index] = element
          }}
          className="otp-box"
          value={digit}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1}`}
          autoFocus={autoFocus && index === 0}
          onChange={handleChange(index)}
          onKeyDown={handleKeyDown(index)}
          onPaste={(event) => {
            event.preventDefault()
            fillFrom(index, event.clipboardData.getData('text'))
          }}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  )
}

export default OtpBoxes
