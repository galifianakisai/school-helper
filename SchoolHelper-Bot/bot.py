import asyncio, os
from aiogram import Bot, Dispatcher
from aiogram.filters import Command
from aiogram.types import Message, InlineKeyboardMarkup, InlineKeyboardButton, WebAppInfo, MenuButtonWebApp, BotCommand
URL=os.environ['APP_URL']
if not URL.startswith('https://'): raise ValueError('APP_URL must use HTTPS')
bot=Bot(os.environ['BOT_TOKEN']); dp=Dispatcher()
@dp.message(Command('start','app','today','tomorrow','homework','settings','help'))
async def launch(message:Message):
    if message.chat.type!='private': return
    await message.answer('School Helper — расписание, задания и учебные материалы. Открой приложение:',reply_markup=InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text='Открыть School Helper',web_app=WebAppInfo(url=URL))]]))
async def main():
    await bot.set_my_commands([BotCommand(command='start',description='Запустить School Helper'),BotCommand(command='app',description='Открыть приложение'),BotCommand(command='help',description='Помощь')]); await bot.set_chat_menu_button(menu_button=MenuButtonWebApp(text='School Helper',web_app=WebAppInfo(url=URL))); await bot.delete_webhook(); await dp.start_polling(bot)
if __name__=='__main__': asyncio.run(main())
